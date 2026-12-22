import { useState } from 'react';
import { Activity, Baby, HeartPulse, Users } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

type RiskGroup = 'children' | 'seniors' | 'athletes' | 'respiratory';

const GROUPS: Array<{ id: RiskGroup; label: string }> = [
  { id: 'children', label: 'Children' },
  { id: 'seniors', label: 'Older Adults' },
  { id: 'athletes', label: 'Athletes' },
  { id: 'respiratory', label: 'Asthma / Heart' },
];

function getGroupAdvice(group: RiskGroup, usAqi: number | null): string {
  const high = usAqi !== null && usAqi > 150;
  const moderate = usAqi !== null && usAqi > 100 && usAqi <= 150;

  switch (group) {
    case 'children':
      if (high) return 'Keep outdoor school play and bus-stop waits brief; use an N95/KF94 mask if walking near traffic.';
      if (moderate) return 'Limit vigorous outdoor play during peak traffic hours and watch for coughing.';
      return 'Normal outdoor play and walking to school are safe today.';
    case 'seniors':
      if (high) return 'Avoid prolonged outdoor walks; choose enclosed transit and keep indoor air filtered.';
      if (moderate) return 'Take shorter outdoor walks at a relaxed pace away from main roads.';
      return 'Good conditions for regular morning or evening walks.';
    case 'athletes':
      if (high) return 'Move high-intensity cardio indoors; heavy breathing increases PM2.5 intake.';
      if (moderate) return 'Schedule workouts during the cleanest 24h window and reduce sprint intensity.';
      return 'Safe for full outdoor training and cycling.';
    case 'respiratory':
      if (high) return 'Carry rescue inhalers, avoid outdoor exertion, and switch to enclosed rail or AC transit.';
      if (moderate) return 'Keep medication accessible and minimize waiting near idling vehicles.';
      return 'Low respiratory risk; maintain your normal routine.';
  }
}

export function HealthGroupAdvisories() {
  const { state } = useAppContext();
  const [group, setGroup] = useState<RiskGroup>('children');
  const usAqi = state.airQuality?.usAqi ?? null;

  return (
    <section
      aria-labelledby="group-advisory-heading"
      className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm transition hover:shadow-md dark:border-slate-700 dark:bg-slate-800/90 sm:p-5"
    >
      <div className="flex items-center gap-2">
        <HeartPulse className="h-5 w-5 text-rose-500" aria-hidden="true" />
        <h2 id="group-advisory-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Health Advisories by Group
        </h2>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Select health risk group">
        {GROUPS.map((g) => {
          const active = group === g.id;
          return (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => { setGroup(g.id); }}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition active:scale-95 ${
                active
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200'
              }`}
            >
              {g.id === 'children' && <Baby className="h-3 w-3" aria-hidden="true" />}
              {g.id === 'seniors' && <Users className="h-3 w-3" aria-hidden="true" />}
              {g.id === 'athletes' && <Activity className="h-3 w-3" aria-hidden="true" />}
              {g.id === 'respiratory' && <HeartPulse className="h-3 w-3" aria-hidden="true" />}
              {g.label}
            </button>
          );
        })}
      </div>

      <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-900/60 dark:text-slate-200">
        {getGroupAdvice(group, usAqi)}
      </p>
    </section>
  );
}