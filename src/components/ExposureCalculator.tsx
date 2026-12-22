import { useState } from 'react';
import { Calculator } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

type CommuteOption = 'walk' | 'cycle' | 'bus' | 'metro';
type RoutePreference = 'fastest' | 'low-exposure';

const MODE_FACTORS: Record<CommuteOption, { label: string; factor: number; note: string }> = {
  walk: { label: 'Walking', factor: 1.0, note: 'Baseline outdoor breathing rate' },
  cycle: { label: 'Cycling', factor: 1.8, note: 'Higher breathing rate increases intake' },
  bus: { label: 'Bus', factor: 0.65, note: 'Partial shelter from ambient PM2.5' },
  metro: { label: 'Metro / AC Rail', factor: 0.35, note: 'Enclosed cabin + air filtration' },
};

export function ExposureCalculator() {
  const { state } = useAppContext();
  const [minutes, setMinutes] = useState(25);
  const [mode, setMode] = useState<CommuteOption>('bus');
  const [routePref, setRoutePref] = useState<RoutePreference>('low-exposure');

  const pm25 = state.airQuality?.pollutants.pm25;
  if (pm25 === null || pm25 === undefined) return null;

  const selected = MODE_FACTORS[mode];
  const routeMultiplier = routePref === 'low-exposure' ? 0.8 : 1.0;
  const effectiveMinutes = routePref === 'low-exposure' ? Math.round(minutes * 1.15) : minutes;

  const doseScore = (pm25 * (effectiveMinutes / 60) * selected.factor * routeMultiplier).toFixed(1);
  const fastestWalkScore = (pm25 * (minutes / 60) * MODE_FACTORS.walk.factor).toFixed(1);

  return (
    <section
      aria-labelledby="exposure-calc-heading"
      className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm transition hover:shadow-md dark:border-slate-700 dark:bg-slate-800/90 sm:p-5"
    >
      <div className="flex items-center gap-2">
        <Calculator className="h-5 w-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
        <h2 id="exposure-calc-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Commute Exposure &amp; Route Toggle
        </h2>
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Compare fastest vs. low-exposure routes at {pm25.toFixed(1)} µg/m³ PM2.5.
      </p>

      <div className="mt-3 space-y-3">
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => { setRoutePref('fastest'); }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition ${
              routePref === 'fastest'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Fastest Route
          </button>
          <button
            type="button"
            onClick={() => { setRoutePref('low-exposure'); }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition ${
              routePref === 'low-exposure'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Low-Exposure Route
          </button>
        </div>

        <div>
          <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-200">
            <label htmlFor="commute-minutes">Base trip duration</label>
            <span>{effectiveMinutes} min</span>
          </div>
          <input
            id="commute-minutes"
            type="range"
            min={5}
            max={90}
            step={5}
            value={minutes}
            onChange={(e) => { setMinutes(Number(e.target.value)); }}
            className="mt-1 w-full accent-sky-600"
          />
        </div>

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {(Object.keys(MODE_FACTORS) as CommuteOption[]).map((key) => {
            const active = mode === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => { setMode(key); }}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-medium transition active:scale-95 ${
                  active
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200'
                }`}
              >
                {MODE_FACTORS[key].label}
              </button>
            );
          })}
        </div>

        <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-900/60">
          <div className="flex items-baseline justify-between">
            <span className="font-medium text-slate-600 dark:text-slate-300">
              Estimated intake ({selected.label}):
            </span>
            <span className="text-lg font-bold text-sky-700 dark:text-sky-400">{doseScore}</span>
          </div>
          <p className="mt-1 text-slate-500 dark:text-slate-400">
            {selected.note} (vs. {fastestWalkScore} walking fastest route).
          </p>
        </div>
      </div>
    </section>
  );
}