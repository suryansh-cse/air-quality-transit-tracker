import { useState } from 'react';
import { CheckSquare, ShieldAlert, ShieldCheck, Square } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { formatDistance } from '../utils/format';

const PREP_STEPS = [
  'Carry an N95 / FFP2 mask for outdoor walks',
  'Wait indoors until 2–3 min before bus/train ETA',
  'Enable air recirculation inside vehicles',
  'Plan return trip during the cleanest hour',
];

export function CommuteAdvisory() {
  const { state } = useAppContext();
  const { airQuality, transit, settings } = state;
  const [checked, setChecked] = useState<string[]>([]);

  if (!airQuality) return null;

  const aqi =
    settings.aqiStandard === 'eu' ? airQuality.euAqi : airQuality.usAqi;
  const nearestStop = transit?.stops[0];
  const nextEta = nearestStop?.departures[0]?.etaMinutes;

  const isElevated =
    aqi !== null && (settings.aqiStandard === 'eu' ? aqi > 40 : aqi > 100);

  let headline = 'Good conditions for walking or cycling to transit';
  let detail =
    'Air quality is currently within comfortable limits for outdoor waiting.';

  if (isElevated) {
    headline = 'High pollution alert — minimize outdoor stop wait time';
    detail =
      'Consider enclosed rail or bus service, wear an N95/FFP2 mask outdoors, and time your walk close to departure.';
  } else if (aqi !== null && aqi > 50 && settings.aqiStandard === 'us') {
    headline = 'Moderate air quality — plan brief outdoor waits';
    detail =
      'Most commuters are unaffected, though sensitive groups should avoid heavy exertion near busy roads.';
  }

  function toggleStep(step: string) {
    setChecked((prev) =>
      prev.includes(step) ? prev.filter((s) => s !== step) : [...prev, step],
    );
  }

  return (
    <section
      aria-labelledby="commute-advisory-heading"
      className={`rounded-2xl border p-4 shadow-sm ${
        isElevated
          ? 'border-amber-300 bg-amber-50/90 dark:border-amber-700 dark:bg-amber-950/40'
          : 'border-emerald-200 bg-emerald-50/80 dark:border-emerald-800 dark:bg-emerald-950/40'
      }`}
    >
      <div className="flex items-start gap-3">
        {isElevated ? (
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
        ) : (
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
        )}
        <div className="flex-1">
          <h2 id="commute-advisory-heading" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {headline}
          </h2>
          <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{detail}</p>
          {nearestStop && (
            <p className="mt-1.5 text-xs font-medium text-slate-800 dark:text-slate-200">
              Nearest stop: {nearestStop.name} ({formatDistance(nearestStop.distanceMeters, settings.distanceUnit)})
              {nextEta !== undefined && nextEta >= 0 ? ` • Next departure in ${String(nextEta)} min` : ''}
            </p>
          )}

          {isElevated && (
            <ul className="mt-3 grid grid-cols-1 gap-1.5 border-t border-amber-200/80 pt-2.5 dark:border-amber-800/60 sm:grid-cols-2">
              {PREP_STEPS.map((step) => {
                const done = checked.includes(step);
                return (
                  <li key={step}>
                    <button
                      type="button"
                      onClick={() => { toggleStep(step); }}
                      aria-pressed={done}
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-xs transition ${
                        done
                          ? 'text-slate-500 line-through dark:text-slate-400'
                          : 'font-medium text-amber-950 hover:bg-amber-100/70 dark:text-amber-200 dark:hover:bg-amber-900/40'
                      }`}
                    >
                      {done ? (
                        <CheckSquare className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                      ) : (
                        <Square className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                      )}
                      <span>{step}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}