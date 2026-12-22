import { useEffect, useState } from 'react';
import { Bus, Clock, LocateFixed, Search, Star, Train } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import type { DepartureStatus, TransitMode } from '../types';
import { formatDistance, formatWalkingTime } from '../utils/format';

const STATUS_BADGES: Record<DepartureStatus, string> = {
  'on-time': 'bg-emerald-100 text-emerald-900',
  delayed: 'bg-rose-100 text-rose-900',
  early: 'bg-sky-100 text-sky-900',
  scheduled: 'bg-slate-100 text-slate-700',
};

const MODE_TABS: Array<{ id: TransitMode | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'bus', label: 'Bus' },
  { id: 'metro', label: 'Metro' },
  { id: 'rail', label: 'Rail' },
  { id: 'tram', label: 'Tram' },
];

type SortMode = 'distance' | 'eta';

function catchabilityBadge(etaMinutes: number, distanceMeters: number): { label: string; cls: string } | null {
  if (etaMinutes < 0) return null;
  const walkMins = Math.max(1, Math.round(distanceMeters / 80));
  const buffer = etaMinutes - walkMins;
  if (buffer < 0) return { label: 'Likely missed', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400' };
  if (buffer <= 2) return { label: 'Leave now!', cls: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200' };
  return { label: `Leave in ${String(buffer)} min`, cls: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200' };
}

export function TransitPanel() {
  const { state, selectStop, toggleFavoriteRoute } = useAppContext();
  const {
    transit,
    transitLoading,
    transitError,
    favoriteRoutes,
    activeLocation,
    selectedStopId,
    settings,
  } = state;
  const [modeFilter, setModeFilter] = useState<TransitMode | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortMode>('distance');
  const [stopQuery, setStopQuery] = useState('');

  useEffect(() => {
    if (!selectedStopId) return;
    document.getElementById(`stop-${selectedStopId}`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  }, [selectedStopId]);

  const queryLower = stopQuery.trim().toLowerCase();
  const filteredStops = (transit?.stops ?? []).filter((stop) => {
    const matchesMode = modeFilter === 'all' || stop.modes.includes(modeFilter);
    if (!matchesMode) return false;
    if (!queryLower) return true;
    return (
      stop.name.toLowerCase().includes(queryLower) ||
      stop.departures.some(
        (d) =>
          d.routeShortName.toLowerCase().includes(queryLower) ||
          d.headsign.toLowerCase().includes(queryLower),
      )
    );
  });

  const stops = [...filteredStops].sort((a, b) => {
    if (sortBy === 'eta') {
      const etaA = a.departures[0]?.etaMinutes ?? 999;
      const etaB = b.departures[0]?.etaMinutes ?? 999;
      return (etaA < 0 ? 999 : etaA) - (etaB < 0 ? 999 : etaB);
    }
    return a.distanceMeters - b.distanceMeters;
  });

  const isRealtimeFeed = transit?.provider === 'transitland';

  return (
    <section
      aria-labelledby="transit-heading"
      aria-live="polite"
      className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm transition hover:shadow-md dark:border-slate-700 dark:bg-slate-800/90 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bus className="h-5 w-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <h2 id="transit-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Nearby Transit Stops &amp; ETAs
          </h2>
          {selectedStopId && (
            <button
              type="button"
              onClick={() => { selectStop(null); }}
              className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-medium text-sky-800 hover:bg-sky-200 dark:bg-sky-950 dark:text-sky-200"
            >
              <LocateFixed className="h-3 w-3" aria-hidden="true" />
              Clear selection
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={stopQuery}
              onChange={(e) => { setStopQuery(e.target.value); }}
              placeholder="Filter stops or routes..."
              aria-label="Filter nearby stops or routes"
              className="w-40 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs text-slate-800 focus:bg-white dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <select
            aria-label="Sort transit stops"
            value={sortBy}
            onChange={(e) => { setSortBy(e.target.value as SortMode); }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="distance">Nearest first</option>
            <option value="eta">Soonest ETA</option>
          </select>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by transit mode">
          {MODE_TABS.map((tab) => {
            const active = modeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => { setModeFilter(tab.id); }}
                className={`rounded-full px-3 py-1 text-xs font-medium transition active:scale-95 ${
                  active
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {isRealtimeFeed ? (
            'Live GTFS-RT feed active'
          ) : (
            <>
              OpenStreetMap / estimated ETAs •{' '}
              <Link to="/settings" className="font-medium text-sky-700 underline dark:text-sky-400">
                Add Transitland key
              </Link>
            </>
          )}
        </span>
      </div>

      {transitError && (
        <div role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {transitError}
        </div>
      )}

      {transit?.provider === 'estimated' && (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="status">
          Estimated stops — not live data. No real transit stops were found nearby.
        </p>
      )}

      {transitLoading && !transit ? (
        <div className="mt-4 space-y-3 animate-pulse" aria-busy="true">
          <div className="h-20 rounded-xl bg-slate-100 dark:bg-slate-700" />
          <div className="h-20 rounded-xl bg-slate-100 dark:bg-slate-700" />
        </div>
      ) : stops.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-600 dark:border-slate-600 dark:text-slate-300">
          No matching transit stops found. Try clearing the filter or increasing the search radius in Settings.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {stops.map((stop) => {
            const isSelected = selectedStopId === stop.id;
            return (
              <li
                key={stop.id}
                id={`stop-${stop.id}`}
                onClick={() => { selectStop(stop.id); }}
                className={`cursor-pointer rounded-xl border p-3.5 transition hover:-translate-y-0.5 hover:shadow-sm ${
                  isSelected
                    ? 'border-sky-500 bg-sky-50/70 ring-2 ring-sky-200 dark:border-sky-400 dark:bg-sky-950/40 dark:ring-sky-900'
                    : 'border-slate-200 bg-white hover:border-sky-300 dark:border-slate-700 dark:bg-slate-900/40 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {stop.modes.includes('rail') || stop.modes.includes('metro') ? (
                      <Train className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    ) : (
                      <Bus className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    )}
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{stop.name}</h3>
                  </div>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {formatDistance(stop.distanceMeters, settings.distanceUnit)} • {formatWalkingTime(stop.distanceMeters)} • {stop.modes.join(', ')}
                  </span>
                </div>

                {stop.departures.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Stop discovered via OpenStreetMap. Add a Transitland API key in Settings for live GTFS-RT departure ETAs.
                  </p>
                ) : (
                  <ul className="mt-2.5 divide-y divide-slate-100 dark:divide-slate-700">
                    {stop.departures.map((dep) => {
                      const favId = `${stop.id}:${dep.routeShortName}`;
                      const isFav = favoriteRoutes.some((r) => r.id === favId);
                      const catchInfo = catchabilityBadge(dep.etaMinutes, stop.distanceMeters);

                      return (
                        <li
                          key={dep.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="inline-flex min-w-[2.5rem] justify-center rounded-lg bg-gradient-to-r from-slate-800 to-slate-900 px-2.5 py-0.5 text-xs font-bold text-white dark:from-sky-600 dark:to-teal-600">
                              {dep.routeShortName}
                            </span>
                            <div>
                              <p className="font-medium text-slate-800 dark:text-slate-100">{dep.headsign}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">{dep.routeLongName}</p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {catchInfo && (
                              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${catchInfo.cls}`}>
                                <Clock className="h-3 w-3" aria-hidden="true" />
                                {catchInfo.label}
                              </span>
                            )}

                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGES[dep.status]}`}>
                              {dep.etaMinutes >= 0
                                ? `${String(dep.etaMinutes)} min (${dep.status})`
                                : dep.scheduledTime}
                            </span>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleFavoriteRoute({
                                  id: favId,
                                  routeShortName: dep.routeShortName,
                                  routeLongName: dep.routeLongName,
                                  stopId: stop.id,
                                  stopName: stop.name,
                                  locationId: activeLocation.id,
                                  mode: dep.mode,
                                });
                              }}
                              aria-label={
                                isFav
                                  ? `Remove route ${dep.routeShortName} from favorites`
                                  : `Save route ${dep.routeShortName} to favorites`
                              }
                              aria-pressed={isFav}
                              className="rounded-md p-1 text-slate-500 transition hover:scale-110 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                            >
                              <Star
                                className={`h-4 w-4 ${isFav ? 'fill-amber-500 text-amber-500' : ''}`}
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
