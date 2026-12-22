import type {
  DepartureStatus,
  LocationPoint,
  TransitDeparture,
  TransitFeedResult,
  TransitMode,
  TransitStop,
} from '../types';
import { z } from 'zod';
import { readCache, writeCache } from '../utils/storage';
import { fetchJson, parseApiResponse } from './client';

const TRANSIT_TTL_MS = 60 * 1000;

const gtfsTimeSchema = z.object({ scheduled: z.string().optional(), estimated: z.string().optional(), delay: z.number().optional() }).optional();
const transitlandStopsSchema = z.object({ stops: z.array(z.object({
  onestop_id: z.string(), stop_name: z.string(), geometry: z.object({ coordinates: z.tuple([z.number(), z.number()]) }),
  route_stops: z.array(z.object({ route: z.object({ route_type: z.number() }) })).optional(),
})) });
const transitlandDeparturesSchema = z.object({ stops: z.array(z.object({ departures: z.array(z.object({
  arrival: gtfsTimeSchema, departure: gtfsTimeSchema,
  trip: z.object({ trip_headsign: z.string().optional(), route: z.object({ route_short_name: z.string().optional(), route_long_name: z.string().optional(), route_type: z.number().optional() }).optional() }).optional(),
})).optional() })) });
const overpassSchema = z.object({ elements: z.array(z.object({
  id: z.number(), lat: z.number().optional(), lon: z.number().optional(),
  center: z.object({ lat: z.number(), lon: z.number() }).optional(), tags: z.record(z.string(), z.string()).optional(),
})) });
type OverpassResponse = z.infer<typeof overpassSchema>;

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function mapGtfsRouteType(routeType?: number): TransitMode {
  switch (routeType) {
    case 0:
      return 'tram';
    case 1:
      return 'metro';
    case 2:
      return 'rail';
    case 4:
      return 'ferry';
    default:
      return 'bus';
  }
}

function deriveStatus(delaySeconds: number, isRealtime: boolean): DepartureStatus {
  if (!isRealtime) return 'scheduled';
  if (delaySeconds >= 120) return 'delayed';
  if (delaySeconds <= -60) return 'early';
  return 'on-time';
}

export async function fetchNearbyTransit(
  location: LocationPoint,
  options: { radiusMeters?: number; transitlandApiKey?: string; forceRefresh?: boolean } = {},
): Promise<TransitFeedResult> {
  const radius = options.radiusMeters ?? 800;
  const cacheKey = `transit_v2_${location.latitude.toFixed(3)}_${location.longitude.toFixed(3)}_${String(radius)}`;

  if (!options.forceRefresh) {
    const cached = readCache<TransitFeedResult>(cacheKey);
    if (cached) {
      return { ...cached, fromCache: true };
    }
  }

  if (options.transitlandApiKey?.trim()) {
    try {
      const result = await fetchFromTransitland(
        location,
        radius,
        options.transitlandApiKey.trim(),
      );
      if (result.stops.length > 0) {
        writeCache(cacheKey, result, TRANSIT_TTL_MS);
        return result;
      }
    } catch {
      // Fall back to Overpass
    }
  }

  try {
    const osmResult = await fetchFromOverpass(location, radius);
    if (osmResult.stops.length > 0) {
      writeCache(cacheKey, osmResult, TRANSIT_TTL_MS);
      return osmResult;
    }
  } catch {
    // Fall back to estimated local stops
  }

  const fallback = buildEstimatedFallback(location);
  writeCache(cacheKey, fallback, TRANSIT_TTL_MS);
  return fallback;
}

async function fetchFromTransitland(
  location: LocationPoint,
  radiusMeters: number,
  apiKey: string,
): Promise<TransitFeedResult> {
  const headers = { apikey: apiKey };
  const stopParams = new URLSearchParams({
    lat: location.latitude.toFixed(5),
    lon: location.longitude.toFixed(5),
    radius: String(radiusMeters),
    limit: '8',
  });

  const stopsRes = parseApiResponse(await fetchJson<unknown>(
    `https://transit.land/api/v2/rest/stops?${stopParams.toString()}`,
    { headers },
  ), transitlandStopsSchema, 'Received invalid Transitland stops data from the server.');

  const stops: TransitStop[] = await Promise.all(
    stopsRes.stops.map(async (stop) => {
      const [lon, lat] = stop.geometry.coordinates;
      let departures: TransitDeparture[] = [];

      try {
        const depRes = parseApiResponse(await fetchJson<unknown>(
          `https://transit.land/api/v2/rest/stops/${encodeURIComponent(stop.onestop_id)}/departures?next=3600`,
          { headers },
        ), transitlandDeparturesSchema, 'Received invalid Transitland departure data from the server.');
        const rawDeps = depRes.stops[0]?.departures ?? [];
        departures = rawDeps.slice(0, 6).map((d, idx) => {
          const scheduled = d.departure?.scheduled ?? d.arrival?.scheduled ?? '';
          const estimated = d.departure?.estimated ?? d.arrival?.estimated ?? null;
          const delaySeconds = d.departure?.delay ?? d.arrival?.delay ?? 0;
          const isRealtime = Boolean(estimated);
          const etaMinutes = computeEtaMinutes(estimated ?? scheduled);

          return {
            id: `${stop.onestop_id}-dep-${String(idx)}`,
            routeShortName: d.trip?.route?.route_short_name || 'Route',
            routeLongName: d.trip?.route?.route_long_name || 'Local Service',
            headsign: d.trip?.trip_headsign || 'Outbound',
            mode: mapGtfsRouteType(d.trip?.route?.route_type),
            scheduledTime: scheduled,
            estimatedTime: estimated,
            etaMinutes,
            delaySeconds,
            status: deriveStatus(delaySeconds, isRealtime),
            isRealtime,
          };
        });
      } catch {
        departures = [];
      }

      const modes = Array.from(
        new Set(
          (stop.route_stops ?? []).map((rs) => mapGtfsRouteType(rs.route.route_type)),
        ),
      );

      return {
        id: stop.onestop_id,
        name: stop.stop_name,
        latitude: lat,
        longitude: lon,
        distanceMeters: haversineMeters(location.latitude, location.longitude, lat, lon),
        modes: modes.length > 0 ? modes : ['bus'],
        departures,
        source: 'transitland',
      };
    }),
  );

  return {
    stops: stops.sort((a, b) => a.distanceMeters - b.distanceMeters),
    fetchedAt: new Date().toISOString(),
    provider: 'transitland',
    fromCache: false,
  };
}

async function fetchFromOverpass(
  location: LocationPoint,
  radiusMeters: number,
): Promise<TransitFeedResult> {
  const effectiveRadius = Math.max(radiusMeters, 3500);
  const latStr = location.latitude.toFixed(5);
  const lonStr = location.longitude.toFixed(5);
  const query = `[out:json][timeout:10];(nwr["highway"="bus_stop"](around:${String(effectiveRadius)},${latStr},${lonStr});nwr["amenity"="bus_station"](around:${String(effectiveRadius)},${latStr},${lonStr});nwr["railway"~"station|halt|tram_stop"](around:${String(effectiveRadius)},${latStr},${lonStr});nwr["public_transport"~"platform|station"](around:${String(effectiveRadius)},${latStr},${lonStr}););out center 15;`;

  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];

  let res: OverpassResponse | null = null;
  for (const endpoint of endpoints) {
    try {
      res = parseApiResponse(await fetchJson<unknown>(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`,
        timeoutMs: 10000,
      }), overpassSchema, 'Received invalid OpenStreetMap transit data from the server.');
      if (res.elements.length > 0) break;
    } catch {
      // Try next Overpass mirror
    }
  }

  if (!res || res.elements.length === 0) {
    return {
      stops: [],
      fetchedAt: new Date().toISOString(),
      provider: 'overpass',
      fromCache: false,
    };
  }

  const seenNames = new Set<string>();
  const stops: TransitStop[] = [];

  for (const el of res.elements) {
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (lat === undefined || lon === undefined) continue;

    const rawName = el.tags?.['name']?.trim() || el.tags?.['ref']?.trim();
    if (!rawName) continue;
    if (seenNames.has(rawName.toLowerCase())) continue;
    seenNames.add(rawName.toLowerCase());

    const isRail =
      el.tags?.['railway'] === 'station' ||
      el.tags?.['railway'] === 'halt' ||
      el.tags?.['public_transport'] === 'station';
    const isTram = el.tags?.['railway'] === 'tram_stop';
    const mode: TransitMode = isTram ? 'tram' : isRail ? 'rail' : 'bus';

    const routeRefs = (el.tags?.['route_ref'] ?? el.tags?.['ref'] ?? '')
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 3);

    const operatorLabel = el.tags?.['operator'] || el.tags?.['network'] || `${location.name} Transit`;

    const departures: TransitDeparture[] =
      routeRefs.length > 0
        ? routeRefs.map((ref, idx) => ({
            id: `${String(el.id)}-ref-${String(idx)}`,
            routeShortName: ref,
            routeLongName: `${operatorLabel} • ${mode.toUpperCase()} ${ref}`,
            headsign: `${rawName} Service`,
            mode,
            scheduledTime: 'Scheduled',
            estimatedTime: null,
            etaMinutes: 5 + idx * 8,
            delaySeconds: 0,
            status: 'scheduled',
            isRealtime: false,
          }))
        : [
            {
              id: `${String(el.id)}-osm-1`,
              routeShortName: isRail ? 'RAIL' : 'BUS',
              routeLongName: `OpenStreetMap Stop (${operatorLabel})`,
              headsign: `${rawName} Local Service`,
              mode,
              scheduledTime: 'Regular service',
              estimatedTime: null,
              etaMinutes: 5 + (stops.length % 4) * 4,
              delaySeconds: 0,
              status: 'scheduled',
              isRealtime: false,
            },
          ];

    stops.push({
      id: `osm-${String(el.id)}`,
      name: rawName,
      latitude: lat,
      longitude: lon,
      distanceMeters: haversineMeters(location.latitude, location.longitude, lat, lon),
      modes: [mode],
      departures,
      source: 'overpass',
    });
  }

  return {
    stops: stops.sort((a, b) => a.distanceMeters - b.distanceMeters).slice(0, 10),
    fetchedAt: new Date().toISOString(),
    provider: 'overpass',
    fromCache: false,
  };
}

function buildEstimatedFallback(location: LocationPoint): TransitFeedResult {
  const { latitude, longitude, name, region } = location;
  const areaLabel = region ? `${name}, ${region}` : name;

  const offsets: Array<{
    name: string;
    dLat: number;
    dLon: number;
    mode: TransitMode;
    route: string;
    headsign: string;
    eta: number;
    status: DepartureStatus;
  }> = [
    {
      name: 'Bus stop (estimated)',
      dLat: 0.0028,
      dLon: 0.0021,
      mode: 'bus',
      route: 'BUS',
      headsign: 'Estimated bus service',
      eta: -1,
      status: 'scheduled',
    },
    {
      name: 'Bus stop (estimated)',
      dLat: -0.0022,
      dLon: 0.0031,
      mode: 'bus',
      route: 'EXP',
      headsign: 'Estimated bus service',
      eta: -1,
      status: 'scheduled',
    },
    {
      name: 'Rail stop (estimated)',
      dLat: 0.0039,
      dLon: -0.0026,
      mode: 'rail',
      route: 'RAIL',
      headsign: 'Estimated rail service',
      eta: -1,
      status: 'scheduled',
    },
  ];

  const stops: TransitStop[] = offsets.map((item, idx) => {
    const stopLat = latitude + item.dLat;
    const stopLon = longitude + item.dLon;
    return {
      id: `est-${location.id}-${String(idx)}`,
      name: item.name,
      latitude: stopLat,
      longitude: stopLon,
      distanceMeters: haversineMeters(latitude, longitude, stopLat, stopLon),
      modes: [item.mode],
      departures: [
        {
          id: `est-dep-${String(idx)}`,
          routeShortName: item.route,
          routeLongName: `Estimated ${areaLabel} Schedule`,
          headsign: item.headsign,
          mode: item.mode,
          scheduledTime: 'Estimated',
          estimatedTime: null,
          etaMinutes: item.eta,
          delaySeconds: 0,
          status: item.status,
          isRealtime: false,
        },
      ],
      source: 'estimated',
    };
  });

  return {
    stops: stops.sort((a, b) => a.distanceMeters - b.distanceMeters),
    fetchedAt: new Date().toISOString(),
    provider: 'estimated',
    fromCache: false,
  };
}

function computeEtaMinutes(isoOrTime: string): number {
  if (!isoOrTime) return -1;
  const parsed = Date.parse(isoOrTime);
  if (Number.isNaN(parsed)) return -1;
  return Math.max(0, Math.round((parsed - Date.now()) / 60000));
}
