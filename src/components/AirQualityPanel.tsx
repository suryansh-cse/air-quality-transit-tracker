import { useEffect, useState } from 'react';
import { Download, Info, Printer, RefreshCw, Wind } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { classifyAqi } from '../utils/aqi';
import { downloadSiteReportCsv } from '../utils/exportCsv';

const POLLUTANT_GUIDE: Record<string, { title: string; limit: string; impact: string }> = {
  'PM2.5': {
    title: 'Fine Particulate Matter (≤ 2.5 µm)',
    limit: 'WHO 24-hour guideline: 15 µg/m³',
    impact: 'Tiny particles from traffic and smoke that penetrate deep into lungs and bloodstream.',
  },
  PM10: {
    title: 'Coarse Particulate Matter (≤ 10 µm)',
    limit: 'WHO 24-hour guideline: 45 µg/m³',
    impact: 'Dust, pollen, and road particles that can irritate eyes, nose, and airways.',
  },
  CO: {
    title: 'Carbon Monoxide',
    limit: 'WHO 24-hour guideline: 4,000 µg/m³',
    impact: 'Colorless gas from vehicle exhaust that reduces oxygen delivery in the body.',
  },
  'NO₂': {
    title: 'Nitrogen Dioxide',
    limit: 'WHO 24-hour guideline: 25 µg/m³',
    impact: 'Traffic-related gas that inflames airways and worsens asthma symptoms.',
  },
  'O₃': {
    title: 'Ground-Level Ozone',
    limit: 'WHO 8-hour guideline: 100 µg/m³',
    impact: 'Forms in sunlight from traffic emissions; can trigger chest tightness and coughing.',
  },
};

export function AirQualityPanel() {
  const { state, refreshData } = useAppContext();
  const { airQuality, aqLoading, aqError, settings, activeLocation, weather, transit } = state;
  const [selectedPollutant, setSelectedPollutant] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(settings.autoRefreshMinutes * 60);

  useEffect(() => {
    setSecondsLeft(settings.autoRefreshMinutes * 60);
  }, [settings.autoRefreshMinutes, airQuality?.fetchedAt]);

  useEffect(() => {
    if (settings.autoRefreshMinutes <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 1 ? prev - 1 : settings.autoRefreshMinutes * 60));
    }, 1000);
    return () => { window.clearInterval(timer); };
  }, [settings.autoRefreshMinutes]);

  const activeAqi =
    settings.aqiStandard === 'eu'
      ? airQuality?.euAqi ?? null
      : airQuality?.usAqi ?? null;

  const category = classifyAqi(activeAqi, settings.aqiStandard);
  const maxScale = settings.aqiStandard === 'eu' ? 120 : 300;
  const gaugePct =
    activeAqi !== null
      ? Math.min(98, Math.max(2, Math.round((activeAqi / maxScale) * 100)))
      : 0;

  const pollutants = [
    { label: 'PM2.5', value: airQuality?.pollutants.pm25, unit: airQuality?.units.pm25 ?? 'µg/m³' },
    { label: 'PM10', value: airQuality?.pollutants.pm10, unit: airQuality?.units.pm10 ?? 'µg/m³' },
    { label: 'CO', value: airQuality?.pollutants.co, unit: airQuality?.units.co ?? 'µg/m³' },
    { label: 'NO₂', value: airQuality?.pollutants.no2, unit: airQuality?.units.no2 ?? 'µg/m³' },
    { label: 'O₃', value: airQuality?.pollutants.o3, unit: airQuality?.units.o3 ?? 'µg/m³' },
  ];

  const guide = selectedPollutant ? POLLUTANT_GUIDE[selectedPollutant] : null;
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <section
      aria-labelledby="air-quality-heading"
      aria-live="polite"
      className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm transition hover:shadow-md dark:border-slate-700 dark:bg-slate-800/90 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Wind className="h-5 w-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <h2 id="air-quality-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Air Quality ({settings.aqiStandard === 'eu' ? 'EU AQI' : 'US AQI'})
          </h2>
          {settings.autoRefreshMinutes > 0 && (
            <span className="hidden rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300 sm:inline">
              Next refresh {mins}m {String(secs).padStart(2, '0')}s
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => { window.print(); }}
            aria-label="Print or save report as PDF"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 active:scale-95 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print / PDF
          </button>

          <button
            type="button"
            onClick={() => { downloadSiteReportCsv({
                location: activeLocation,
                airQuality,
                weather,
                transit,
              }); }
            }
            aria-label="Export current report as CSV"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 active:scale-95 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => void refreshData(true)}
            disabled={aqLoading}
            aria-label="Refresh air quality data"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 active:scale-95 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${aqLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {aqError && (
        <div role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {aqError}
        </div>
      )}

      {aqLoading && !airQuality ? (
        <div className="mt-4 space-y-3 animate-pulse" aria-busy="true">
          <div className="h-24 rounded-xl bg-slate-100 dark:bg-slate-700" />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {pollutants.map((p) => (
              <div key={p.label} className="h-16 rounded-lg bg-slate-100 dark:bg-slate-700" />
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className={`mt-4 rounded-2xl border p-4 ${category.borderClass} bg-gradient-to-br from-slate-50 to-white dark:from-slate-900/70 dark:to-slate-800/70`}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Composite Index
                </p>
                <div className="mt-1 flex items-baseline gap-3">
                  <span className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                    {activeAqi !== null ? Math.round(activeAqi) : '—'}
                  </span>
                  <span className={`rounded-full px-3 py-0.5 text-xs font-semibold shadow-sm ${category.badgeClass}`}>
                    {category.label}
                  </span>
                </div>
                <p className={`mt-1.5 text-sm ${category.textClass}`}>{category.guidance}</p>
              </div>

              {airQuality && (
                <div className="text-right text-xs text-slate-500 dark:text-slate-400">
                  <p>Source: {airQuality.provider === 'openaq' ? 'OpenAQ + Open-Meteo' : 'Open-Meteo'}</p>
                  <p>{airQuality.fromCache ? 'Cached reading' : 'Live reading'}</p>
                  <p>Updated: {new Date(airQuality.fetchedAt).toLocaleTimeString()}</p>
                </div>
              )}
            </div>

            {activeAqi !== null && (
              <div className="mt-4">
                <div className="relative h-2.5 w-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 via-orange-500 to-purple-600">
                  <div
                    style={{ left: `${String(gaugePct)}%` }}
                    className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-slate-900 shadow transition-all duration-500 dark:bg-white"
                  />
                </div>
                <div className="mt-1 flex justify-between text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  <span>Good (0)</span>
                  <span>Moderate</span>
                  <span>Unhealthy</span>
                  <span>Hazardous ({String(maxScale)}+)</span>
                </div>
              </div>
            )}
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {pollutants.map((item) => {
              const isOpen = selectedPollutant === item.label;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => { setSelectedPollutant(isOpen ? null : item.label); }}
                  aria-expanded={isOpen}
                  className={`rounded-xl border p-3 text-left transition hover:-translate-y-0.5 hover:shadow-sm active:scale-95 ${
                    isOpen
                      ? 'border-sky-500 bg-sky-50/80 ring-2 ring-sky-200 dark:border-sky-400 dark:bg-sky-950/50 dark:ring-sky-900'
                      : 'border-slate-200 bg-slate-50/70 hover:border-sky-300 dark:border-slate-700 dark:bg-slate-900/50'
                  }`}
                >
                  <dt className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                    <span>{item.label}</span>
                    <Info className="h-3.5 w-3.5 text-sky-500 opacity-80" aria-hidden="true" />
                  </dt>
                  <dd className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                    {item.value !== null && item.value !== undefined
                      ? item.value.toFixed(1)
                      : '—'}
                    <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">{item.unit}</span>
                  </dd>
                </button>
              );
            })}
          </dl>

          {guide && (
            <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50/80 p-3.5 text-xs text-slate-800 dark:border-sky-800 dark:bg-sky-950/40 dark:text-slate-200">
              <p className="font-semibold text-slate-900 dark:text-slate-100">{guide.title}</p>
              <p className="mt-0.5 font-medium text-sky-700 dark:text-sky-300">{guide.limit}</p>
              <p className="mt-1">{guide.impact}</p>
            </div>
          )}
        </>
      )}
    </section>
  );
}