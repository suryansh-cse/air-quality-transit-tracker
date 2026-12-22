import { useEffect, useState } from 'react';
import { Clock, Star, StickyNote, Trash2 } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { storage } from '../utils/storage';

export function FavoritesPanel() {
  const {
    state,
    selectLocation,
    toggleFavoriteLocation,
    toggleFavoriteRoute,
    clearHistory,
  } = useAppContext();

  const [note, setNote] = useState('');
  const [noteSaved, setNoteSaved] = useState(false);

  useEffect(() => {
    const allNotes = storage.getCityNotes();
    setNote(allNotes[state.activeLocation.id] ?? '');
    setNoteSaved(false);
  }, [state.activeLocation.id]);

  function handleSaveNote() {
    storage.saveCityNote(state.activeLocation.id, note);
    setNoteSaved(true);
    window.setTimeout(() => { setNoteSaved(false); }, 1800);
  }

  return (
    <aside
      aria-labelledby="favorites-heading"
      className="space-y-4 rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm dark:border-slate-700 dark:bg-slate-800/90 sm:p-5"
    >
      <div>
        <div className="flex items-center gap-2">
          <Star className="h-5 w-5 text-amber-500" aria-hidden="true" />
          <h2 id="favorites-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Saved Locations
          </h2>
        </div>

        {state.favoriteLocations.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Save locations from the header bar for one-click air quality and transit checks.
          </p>
        ) : (
          <ul className="mt-2.5 space-y-1.5">
            {state.favoriteLocations.map((loc) => (
              <li
                key={loc.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700"
              >
                <button
                  type="button"
                  onClick={() => { selectLocation(loc); }}
                  className="flex-1 text-left font-medium text-slate-800 hover:text-sky-700 dark:text-slate-200 dark:hover:text-sky-400"
                >
                  {loc.name}
                  {loc.region ? `, ${loc.region}` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => { toggleFavoriteLocation(loc); }}
                  aria-label={`Remove ${loc.name} from saved locations`}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-700"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Preferred Transit Routes</h3>
        {state.favoriteRoutes.length === 0 ? (
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Star a route in the transit panel to pin it here.
          </p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {state.favoriteRoutes.map((route) => (
              <li
                key={route.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-900/50"
              >
                <div>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{route.routeShortName}</span>{' '}
                  <span className="text-slate-600 dark:text-slate-300">at {route.stopName}</span>
                </div>
                <button
                  type="button"
                  onClick={() => { toggleFavoriteRoute(route); }}
                  aria-label={`Remove route ${route.routeShortName} from favorites`}
                  className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-rose-600 dark:hover:bg-slate-700"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <StickyNote className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Notes for {state.activeLocation.name}
            </h3>
          </div>
          {noteSaved && <span className="text-[11px] font-medium text-emerald-600">Saved!</span>}
        </div>
        <textarea
          rows={2}
          value={note}
          onChange={(e) => { setNote(e.target.value); }}
          placeholder="Add a personal commute note for this city..."
          className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 p-2 text-xs text-slate-800 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        />
        <button
          type="button"
          onClick={handleSaveNote}
          className="mt-1.5 rounded-lg bg-slate-900 px-3 py-1 text-xs font-medium text-white transition hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-700"
        >
          Save Note
        </button>
      </div>

      <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Recent Searches</h3>
          </div>
          {state.searchHistory.length > 0 && (
            <button
              type="button"
              onClick={clearHistory}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400"
            >
              Clear
            </button>
          )}
        </div>

        {state.searchHistory.length === 0 ? (
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">No recent searches yet.</p>
        ) : (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {state.searchHistory.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => { selectLocation(item); }}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-sky-50 hover:text-sky-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  {item.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}