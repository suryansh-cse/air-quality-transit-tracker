import { useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import { Activity, BookOpen, Moon, Settings as SettingsIcon, Sparkles, Sun, X } from 'lucide-react';
import { AppProvider, useAppContext } from './context/AppContext';
import { Dashboard } from './pages/Dashboard';
import { Settings } from './pages/Settings';
import { AirPulseAssistant } from './components/AirPulseAssistant';

function AppShell() {
  const { state, updateSettings } = useAppContext();
  const [showMethodModal, setShowMethodModal] = useState(false);
  const isDark = state.settings.darkMode;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.key === '/') {
        e.preventDefault();
        document.getElementById('location-search-input')?.focus();
      } else if (e.key.toLowerCase() === 'd') {
        updateSettings({ darkMode: !isDark });
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => { window.removeEventListener('keydown', handleKeyDown); };
  }, [isDark, updateSettings]);

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-sky-50 via-slate-50 to-emerald-50/70 text-slate-900 transition-colors dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only sr-only-focusable rounded bg-sky-800 px-3 py-2 text-sm font-medium text-white"
      >
        Skip to main content
      </a>

      <div className="h-1.5 w-full bg-gradient-to-r from-sky-500 via-teal-400 to-emerald-500" />

      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/85">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-600 to-teal-500 text-white shadow-sm">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  AirPulse
                </h1>
                <span className="hidden items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 sm:inline-flex">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  Live
                </span>
              </div>
              <p className="hidden text-[11px] text-slate-500 dark:text-slate-400 sm:flex sm:items-center sm:gap-1">
                <Sparkles className="h-3 w-3 text-sky-500" aria-hidden="true" />
                Smart Air Quality, Weather &amp; Transit (Press / to search, D for theme)
              </p>
            </div>
          </div>

          <nav aria-label="Primary navigation" className="flex items-center gap-2">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `rounded-xl px-3.5 py-1.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`
              }
            >
              Dashboard
            </NavLink>
            <NavLink
              to="/settings"
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`
              }
            >
              <SettingsIcon className="h-4 w-4" aria-hidden="true" />
              Settings
            </NavLink>

            <button
              type="button"
              onClick={() => { updateSettings({ darkMode: !isDark }); }}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={isDark}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 shadow-sm transition hover:scale-105 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700"
            >
              {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            </button>
          </nav>
        </div>
      </header>

      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>

      <AirPulseAssistant />

      <footer className="border-t border-slate-200/80 bg-white/80 py-4 text-xs text-slate-500 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <p>
            <span className="font-semibold text-slate-700 dark:text-slate-200">AirPulse</span> • Built by Sumit Mishra &amp; Anfas Jamal • Data: Open-Meteo, OpenAQ, OpenStreetMap &amp; Transitland
          </p>
          <button
            type="button"
            onClick={() => { setShowMethodModal(true); }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <BookOpen className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            How It Works
          </button>
        </div>
      </footer>

      {showMethodModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="methodology-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 id="methodology-title" className="text-base font-bold text-slate-900 dark:text-slate-100">
                How AirPulse Works
              </h2>
              <button
                type="button"
                onClick={() => { setShowMethodModal(false); }}
                aria-label="Close methodology dialog"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <li>
                <strong className="text-slate-900 dark:text-slate-100">Air Quality &amp; Weather:</strong> Live hourly and 5-day forecasts come from Open-Meteo (with optional OpenAQ v3 ground-station enrichment).
              </li>
              <li>
                <strong className="text-slate-900 dark:text-slate-100">Transit Discovery:</strong> Nearby stops are queried via Transitland v2 (with a key) or OpenStreetMap Overpass API, falling back to local estimates when unavailable.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-slate-100">Exposure Estimator:</strong> Multiplies ambient PM2.5 by trip duration and mode ventilation/filtration factors (e.g., 0.35x for enclosed AC metro vs. 1.8x for cycling).
              </li>
              <li>
                <strong className="text-slate-900 dark:text-slate-100">Offline &amp; Privacy:</strong> Favorites, history, and TTL caches stay strictly in your browser&apos;s LocalStorage.
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </AppProvider>
  );
}
