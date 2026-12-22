import type { AirQualityData, HourlyAqiPoint, LocationPoint } from '../types';
import { z } from 'zod';
import { readCache, writeCache } from '../utils/storage';
import { fetchJson, parseApiResponse } from './client';

const AIR_QUALITY_TTL_MS = 10 * 60 * 1000;

const nullableNumber = z.number().nullable().optional();
const airQualitySchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  current: z.object({
    time: z.string(),
    us_aqi: nullableNumber,
    european_aqi: nullableNumber,
    pm2_5: nullableNumber,
    pm10: nullableNumber,
    carbon_monoxide: nullableNumber,
    nitrogen_dioxide: nullableNumber,
    ozone: nullableNumber,
  }),
  current_units: z.object({
    pm2_5: z.string().optional(), pm10: z.string().optional(), carbon_monoxide: z.string().optional(),
    nitrogen_dioxide: z.string().optional(), ozone: z.string().optional(),
  }).optional(),
  hourly: z.object({ time: z.array(z.string()), us_aqi: z.array(nullableNumber).optional(), pm2_5: z.array(nullableNumber).optional() }),
});
const openAqLocationsSchema = z.object({ results: z.array(z.object({ id: z.number(), sensors: z.array(z.object({ id: z.number(), parameter: z.object({ name: z.string() }) })) })) });
const openAqLatestSchema = z.object({ results: z.array(z.object({ sensorsId: z.number(), value: z.number() })) });

export async function fetchAirQuality(
  location: LocationPoint,
  options: { openaqApiKey?: string; forceRefresh?: boolean } = {},
): Promise<AirQualityData> {
  const cacheKey = `aq_${location.latitude.toFixed(3)}_${location.longitude.toFixed(3)}`;

  if (!options.forceRefresh) {
    const cached = readCache<AirQualityData>(cacheKey);
    if (cached) {
      return { ...cached, fromCache: true };
    }
  }

  const params = new URLSearchParams({
    latitude: location.latitude.toFixed(4),
    longitude: location.longitude.toFixed(4),
    current: [
      'us_aqi',
      'european_aqi',
      'pm2_5',
      'pm10',
      'carbon_monoxide',
      'nitrogen_dioxide',
      'ozone',
    ].join(','),
    hourly: 'us_aqi,pm2_5',
    forecast_days: '1',
    timezone: 'auto',
  });

  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?${params.toString()}`;
  const raw = parseApiResponse(await fetchJson<unknown>(url), airQualitySchema, 'Received invalid air quality data from the server.');

  const hourly: HourlyAqiPoint[] = raw.hourly.time.slice(0, 24).map((time, idx) => ({
    time,
    usAqi: raw.hourly.us_aqi?.[idx] ?? null,
    pm25: raw.hourly.pm2_5?.[idx] ?? null,
  }));

  const result: AirQualityData = {
    locationId: location.id,
    latitude: raw.latitude,
    longitude: raw.longitude,
    usAqi: raw.current.us_aqi ?? null,
    euAqi: raw.current.european_aqi ?? null,
    pollutants: {
      pm25: raw.current.pm2_5 ?? null,
      pm10: raw.current.pm10 ?? null,
      co: raw.current.carbon_monoxide ?? null,
      no2: raw.current.nitrogen_dioxide ?? null,
      o3: raw.current.ozone ?? null,
    },
    hourly,
    units: {
      pm25: raw.current_units?.pm2_5 ?? 'µg/m³',
      pm10: raw.current_units?.pm10 ?? 'µg/m³',
      co: raw.current_units?.carbon_monoxide ?? 'µg/m³',
      no2: raw.current_units?.nitrogen_dioxide ?? 'µg/m³',
      o3: raw.current_units?.ozone ?? 'µg/m³',
    },
    fetchedAt: raw.current.time,
    provider: 'open-meteo',
    fromCache: false,
  };

  if (options.openaqApiKey?.trim()) {
    try {
      const stationData = await fetchOpenAqNearest(
        location.latitude,
        location.longitude,
        options.openaqApiKey.trim(),
      );
      if (stationData) {
        result.pollutants = {
          pm25: stationData.pm25 ?? result.pollutants.pm25,
          pm10: stationData.pm10 ?? result.pollutants.pm10,
          co: stationData.co ?? result.pollutants.co,
          no2: stationData.no2 ?? result.pollutants.no2,
          o3: stationData.o3 ?? result.pollutants.o3,
        };
        result.provider = 'openaq';
      }
    } catch {
      // Keep Open-Meteo reading
    }
  }

  writeCache(cacheKey, result, AIR_QUALITY_TTL_MS);
  return result;
}

async function fetchOpenAqNearest(
  latitude: number,
  longitude: number,
  apiKey: string,
): Promise<{
  pm25?: number;
  pm10?: number;
  co?: number;
  no2?: number;
  o3?: number;
} | null> {
  const headers = { 'X-API-Key': apiKey };
  const locParams = new URLSearchParams({
    coordinates: `${latitude.toFixed(4)},${longitude.toFixed(4)}`,
    radius: '15000',
    limit: '1',
  });
  const locations = parseApiResponse(await fetchJson<unknown>(
    `https://api.openaq.org/v3/locations?${locParams.toString()}`,
    { headers },
  ), openAqLocationsSchema, 'Received invalid OpenAQ location data from the server.');

  const station = locations.results[0];
  if (!station) return null;

  const latest = parseApiResponse(await fetchJson<unknown>(
    `https://api.openaq.org/v3/locations/${String(station.id)}/latest`,
    { headers },
  ), openAqLatestSchema, 'Received invalid OpenAQ readings from the server.');

  const sensorToParam = new Map(
    station.sensors.map((s) => [s.id, s.parameter.name.toLowerCase()]),
  );

  const output: Record<string, number> = {};
  for (const item of latest.results) {
    const paramName = sensorToParam.get(item.sensorsId);
    if (paramName) {
      output[paramName] = item.value;
    }
  }

  return {
    pm25: output['pm25'],
    pm10: output['pm10'],
    co: output['co'],
    no2: output['no2'],
    o3: output['o3'],
  };
}
