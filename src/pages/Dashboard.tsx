import { useState } from 'react';
import { BarChart3, Bus, LayoutGrid, Wind } from 'lucide-react';
import { AirQualityPanel } from '../components/AirQualityPanel';
import { AirQualityTrend } from '../components/AirQualityTrend';
import { CityCompare } from '../components/CityCompare';
import { CommuteAdvisory } from '../components/CommuteAdvisory';
import { ExposureCalculator } from '../components/ExposureCalculator';
import { FavoritesPanel } from '../components/FavoritesPanel';
import { HealthGroupAdvisories } from '../components/HealthGroupAdvisories';
import { LocationPicker } from '../components/LocationPicker';
import { MapView } from '../components/MapView';
import { OutdoorComfortCard } from '../components/OutdoorComfortCard';
import { SeasonalContext } from '../components/SeasonalContext';
import { TransitPanel } from '../components/TransitPanel';
import { WeatherPanel } from '../components/WeatherPanel';

type DashboardTab = 'overview' | 'transit' | 'analytics' | 'all';

const TABS: Array<{ id: DashboardTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'transit', label: 'Transit & Map' },
  { id: 'analytics', label: 'Trends & Compare' },
  { id: 'all', label: 'All Panels' },
];

export function Dashboard() {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');

  return (
    <div className="space-y-5">
      <LocationPicker />
      <CommuteAdvisory />

      <div
        role="tablist"
        aria-label="Dashboard sections"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/90 p-2 shadow-sm dark:border-slate-700 dark:bg-slate-800/90"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => { setActiveTab(tab.id); }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition active:scale-95 sm:text-sm ${
                active
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {tab.id === 'overview' && <Wind className="h-4 w-4" aria-hidden="true" />}
              {tab.id === 'transit' && <Bus className="h-4 w-4" aria-hidden="true" />}
              {tab.id === 'analytics' && <BarChart3 className="h-4 w-4" aria-hidden="true" />}
              {tab.id === 'all' && <LayoutGrid className="h-4 w-4" aria-hidden="true" />}
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            <AirQualityPanel />
            <WeatherPanel />
          </div>
          <div className="space-y-5 lg:col-span-1">
            <OutdoorComfortCard />
            <HealthGroupAdvisories />
            <FavoritesPanel />
          </div>
        </div>
      )}

      {activeTab === 'transit' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            <MapView />
            <TransitPanel />
          </div>
          <div className="space-y-5 lg:col-span-1">
            <ExposureCalculator />
            <FavoritesPanel />
          </div>
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            <AirQualityTrend />
            <CityCompare />
          </div>
          <div className="space-y-5 lg:col-span-1">
            <SeasonalContext />
            <HealthGroupAdvisories />
          </div>
        </div>
      )}

      {activeTab === 'all' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            <WeatherPanel />
            <AirQualityPanel />
            <AirQualityTrend />
            <MapView />
            <TransitPanel />
          </div>
          <div className="space-y-5 lg:col-span-1">
            <OutdoorComfortCard />
            <HealthGroupAdvisories />
            <SeasonalContext />
            <ExposureCalculator />
            <FavoritesPanel />
            <CityCompare />
          </div>
        </div>
      )}
    </div>
  );
}