import { useState, type FormEvent } from 'react';
import { Check, Crosshair, MapPin, Search, Share2, Star } from 'lucide-react';
import { reverseGeocode, searchLocations } from '../api/geocoding';
import { useAppContext } from '../context/AppContext';
import type { LocationPoint } from '../types';

const QUICK_CITIES: LocationPoint[] = [
  { id: '30.7333,76.7794', name: 'Chandigarh', region: 'Punjab', country: 'India', latitude: 30.7333, longitude: 76.7794, source: 'search' },
  { id: '31.6340,74.8723', name: 'Amritsar', region: 'Punjab', country: 'India', latitude: 31.634, longitude: 74.8723, source: 'search' },
  { id: '28.6139,77.2090', name: 'New Delhi', region: 'Delhi', country: 'India', latitude: 28.6139, longitude: 77.209, source: 'search' },
  { id: '51.5074,-0.1278', name: 'London', region: 'England', country: 'UK', latitude: 51.5074, longitude: -0.1278, source: 'search' },
  { id: '35.6762,139.6503', name: 'Tokyo', region: 'Tokyo', country: 'Japan', latitude: 35.6762, longitude: 139.6503, source: 'search' },
];

export function LocationPicker() {
  const { state, selectLocation, toggleFavoriteLocation } = useAppContext();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationPoint[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isFavorite = state.favoriteLocations.some(
    (loc) => loc.id === state.activeLocation.id,
  );

  async function handleShare() {
    const params = new URLSearchParams({
      city: state.activeLocation.name,
      lat: state.activeLocation.latitude.toFixed(4),
      lon: state.activeLocation.longitude.toFixed(4),
    });
    const shareUrl = `${window.location.origin}/?${params.toString()}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => { setCopied(false); }, 2000);
    } catch {
      setError(`Copy link: ${shareUrl}`);
    }
  }

  async function handleSearch(event: FormEvent) {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setError('Enter at least 2 characters to search for a city or neighborhood.');
      return;
    }

    setSearching(true);
    setError(null);
    try {
      const matches = await searchLocations(trimmed);
      setResults(matches);
      if (matches.length === 0) {
        setError(`No locations matched "${trimmed}". Try another city name.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Location search failed.');
    } finally {
      setSearching(false);
    }
  }

  function handleGeolocate() {
    if (!('geolocation' in navigator)) {
      setError('Geolocation is not supported by this browser.');
      return;
    }

    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        void reverseGeocode(
          position.coords.latitude,
          position.coords.longitude,
        )
          .then((point) => {
            selectLocation(point);
            setResults([]);
          })
          .finally(() => { setLocating(false); });
      },
      (geoErr) => {
        setLocating(false);
        setError(
          geoErr.code === geoErr.PERMISSION_DENIED
            ? 'Location permission was denied. Please search for a city manually.'
            : 'Unable to determine your current location.',
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  }

  return (
    <section
      aria-labelledby="location-picker-heading"
      className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm transition hover:shadow-md dark:border-slate-700 dark:bg-slate-800/90 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="location-picker-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {state.activeLocation.name}
              {state.activeLocation.region ? `, ${state.activeLocation.region}` : ''}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {state.activeLocation.country ? `${state.activeLocation.country} • ` : ''}
              {state.activeLocation.latitude.toFixed(3)}, {state.activeLocation.longitude.toFixed(3)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleShare()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 active:scale-95 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" /> : <Share2 className="h-4 w-4" aria-hidden="true" />}
            {copied ? 'Copied!' : 'Share'}
          </button>

          <button
            type="button"
            onClick={() => { toggleFavoriteLocation(state.activeLocation); }}
            aria-pressed={isFavorite}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-sm font-medium transition active:scale-95 ${
              isFavorite
                ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <Star className={`h-4 w-4 ${isFavorite ? 'fill-amber-500 text-amber-500' : ''}`} aria-hidden="true" />
            {isFavorite ? 'Saved' : 'Save Location'}
          </button>
        </div>
      </div>

      <form onSubmit={handleSearch} className="mt-4 flex flex-col gap-2 sm:flex-row" role="search">
        <label htmlFor="location-search-input" className="sr-only">
          Search city or location
        </label>
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="location-search-input"
            type="search"
            value={query}
            onChange={(e) => { setQuery(e.target.value); }}
            placeholder="Search any city or neighborhood..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={searching}
            className="rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:from-sky-700 hover:to-teal-700 active:scale-95 disabled:opacity-60"
          >
            {searching ? 'Searching...' : 'Search'}
          </button>
          <button
            type="button"
            onClick={handleGeolocate}
            disabled={locating}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 active:scale-95 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
          >
            <Crosshair className={`h-4 w-4 ${locating ? 'animate-spin' : ''}`} aria-hidden="true" />
            {locating ? 'Locating...' : 'Use GPS'}
          </button>
        </div>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Quick jump:</span>
        {QUICK_CITIES.map((city) => {
          const isActive = state.activeLocation.id === city.id;
          return (
            <button
              key={city.id}
              type="button"
              onClick={() => { selectLocation(city); }}
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition active:scale-95 ${
                isActive
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-sky-100 hover:text-sky-800 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-sky-900'
              }`}
            >
              {city.name}
            </button>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-400">
          {error}
        </p>
      )}

      {results.length > 0 && (
        <ul
          aria-label="Location search results"
          className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50 dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-900"
        >
          {results.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  selectLocation(item);
                  setResults([]);
                  setQuery('');
                }}
                className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm transition hover:bg-sky-50 dark:hover:bg-slate-800"
              >
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {item.name}
                  {item.region ? `, ${item.region}` : ''}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">{item.country}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}