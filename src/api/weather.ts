import type { LocationPoint, WeatherData } from '../types';
import { z } from 'zod';
import { readCache, writeCache } from '../utils/storage';
import { fetchJson, parseApiResponse } from './client';

const WEATHER_TTL_MS = 10 * 60 * 1000;

const nullableNumber = z.number().nullable().optional();
const weatherSchema = z.object({
  current: z.object({
    time: z.string(), temperature_2m: nullableNumber, apparent_temperature: nullableNumber,
    relative_humidity_2m: nullableNumber, wind_speed_10m: nullableNumber, weather_code: nullableNumber,
  }),
  daily: z.object({
    time: z.array(z.string()), temperature_2m_max: z.array(nullableNumber).optional(),
    temperature_2m_min: z.array(nullableNumber).optional(), weather_code: z.array(nullableNumber).optional(),
    uv_index_max: z.array(nullableNumber).optional(), sunrise: z.array(z.string()).optional(), sunset: z.array(z.string()).optional(),
  }),
});

export function describeWmoCode(code: number | null): string {
  if (code === null) return 'Unavailable';
  if (code === 0) return 'Clear Sky';
  if (code <= 3) return 'Partly Cloudy';
  if (code === 45 || code === 48) return 'Fog / Haze';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Rain Showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Cloudy';
}

export async function fetchWeather(
  location: LocationPoint,
  options: { forceRefresh?: boolean } = {},
): Promise<WeatherData> {
  const cacheKey = `wx_v3_${location.latitude.toFixed(3)}_${location.longitude.toFixed(3)}`;

  if (!options.forceRefresh) {
    const cached = readCache<WeatherData>(cacheKey);
    if (cached) {
      return { ...cached, fromCache: true };
    }
  }

  const params = new URLSearchParams({
    latitude: location.latitude.toFixed(4),
    longitude: location.longitude.toFixed(4),
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code',
    daily: 'temperature_2m_max,temperature_2m_min,weather_code,uv_index_max,sunrise,sunset',
    forecast_days: '5',
    timezone: 'auto',
  });

  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
  const raw = parseApiResponse(await fetchJson<unknown>(url), weatherSchema, 'Received invalid weather data from the server.');
  const code = raw.current.weather_code ?? null;

  const daily = raw.daily.time.slice(0, 5).map((date, idx) => {
    const dayCode = raw.daily.weather_code?.[idx] ?? null;
    return {
      date,
      tempMaxC: raw.daily.temperature_2m_max?.[idx] ?? null,
      tempMinC: raw.daily.temperature_2m_min?.[idx] ?? null,
      conditionLabel: describeWmoCode(dayCode),
    };
  });

  const result: WeatherData = {
    locationId: location.id,
    temperatureC: raw.current.temperature_2m ?? null,
    feelsLikeC: raw.current.apparent_temperature ?? null,
    humidityPct: raw.current.relative_humidity_2m ?? null,
    windSpeedKmh: raw.current.wind_speed_10m ?? null,
    weatherCode: code,
    conditionLabel: describeWmoCode(code),
    uvIndexMax: raw.daily.uv_index_max?.[0] ?? null,
    sunrise: raw.daily.sunrise?.[0] ?? null,
    sunset: raw.daily.sunset?.[0] ?? null,
    daily,
    fetchedAt: raw.current.time,
    fromCache: false,
  };

  writeCache(cacheKey, result, WEATHER_TTL_MS);
  return result;
}
