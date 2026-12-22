import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { LocateFixed, MapPin } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { formatDistance } from '../utils/format';

function popup(lines: Array<[string, string]>): HTMLElement {
  const el = document.createElement('div');
  for (const [title, detail] of lines) {
    const strong = document.createElement('strong');
    strong.textContent = title;
    el.append(strong, document.createElement('br'), document.createTextNode(detail));
  }
  return el;
}

function aqiZoneColor(usAqi: number | null): string {
  if (usAqi === null) return '#0ea5e9';
  if (usAqi <= 50) return '#10b981';
  if (usAqi <= 100) return '#f59e0b';
  if (usAqi <= 150) return '#f97316';
  if (usAqi <= 200) return '#e11d48';
  return '#7e22ce';
}

export function MapView() {
  const { state, selectStop } = useAppContext();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [state.activeLocation.latitude, state.activeLocation.longitude],
      zoom: 14,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    const { latitude, longitude, name } = state.activeLocation;
    if (!state.selectedStopId) {
      map.setView([latitude, longitude], 14);
    }
    group.clearLayers();

    const zoneColor = aqiZoneColor(state.airQuality?.usAqi ?? null);
    L.circle([latitude, longitude], {
      radius: state.settings.transitRadiusMeters,
      color: zoneColor,
      fillColor: zoneColor,
      fillOpacity: 0.12,
      weight: 1.5,
      dashArray: '4 4',
    }).addTo(group);

    L.circleMarker([latitude, longitude], {
      radius: 9,
      color: '#0369a1',
      fillColor: '#0ea5e9',
      fillOpacity: 0.9,
      weight: 2,
    })
      .bindPopup(popup([[name, `US AQI: ${state.airQuality?.usAqi !== null && state.airQuality?.usAqi !== undefined ? String(Math.round(state.airQuality.usAqi)) : 'N/A'}`]]))
      .addTo(group);

    for (const stop of state.transit?.stops ?? []) {
      const isSelected = state.selectedStopId === stop.id;
      const marker = L.circleMarker([stop.latitude, stop.longitude], {
        radius: isSelected ? 9 : 6,
        color: isSelected ? '#0284c7' : '#0f172a',
        fillColor: isSelected ? '#38bdf8' : '#f59e0b',
        fillOpacity: 0.95,
        weight: isSelected ? 3 : 1.5,
      })
        .bindPopup(popup([[stop.name, `${formatDistance(stop.distanceMeters, state.settings.distanceUnit)} away`]]))
        .on('click', () => { selectStop(stop.id); })
        .addTo(group);

      if (isSelected) {
        map.panTo([stop.latitude, stop.longitude], { animate: true });
        marker.openPopup();
      }
    }
  }, [
    state.activeLocation,
    state.airQuality,
    state.transit,
    state.selectedStopId,
    state.settings.distanceUnit,
    state.settings.transitRadiusMeters,
    selectStop,
  ]);

  function handleResetCenter() {
    selectStop(null);
    mapRef.current?.setView(
      [state.activeLocation.latitude, state.activeLocation.longitude],
      14,
      { animate: true },
    );
  }

  return (
    <section
      aria-labelledby="map-view-heading"
      className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm transition hover:shadow-md dark:border-slate-700 dark:bg-slate-800/90 sm:p-5"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <h2 id="map-view-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Area, AQI Zone &amp; Stop Map
          </h2>
        </div>

        <button
          type="button"
          onClick={handleResetCenter}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
        >
          <LocateFixed className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
          Reset Center
        </button>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-sky-500" /> Active City
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Transit Stop ({state.transit?.stops.length ?? 0})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border border-dashed border-slate-500" /> AQI Radius
        </span>
      </div>

      <div
        ref={containerRef}
        role="region"
        aria-label={`Interactive map centered on ${state.activeLocation.name}`}
        className="h-72 w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700"
      />
    </section>
  );
}
