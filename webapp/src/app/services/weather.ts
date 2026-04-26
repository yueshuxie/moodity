import { ApiError, metaApi, WeatherContextResponse } from './api';

export interface CreationWeatherContext {
  weather: string;
  timeOfDay: string;
  location: string;
}

interface CachedCreationWeather {
  payload: CreationWeatherContext;
  expiresAt: number;
}

const CACHE_KEY = 'gm_creation_weather_context_v2';
const CACHE_TTL_MS = 10 * 60 * 1000;
const POSITION_TIMEOUT_MS = 6000;
let inFlightRequest: Promise<CreationWeatherContext | null> | null = null;

function clampLocationNumber(value: number): number {
  return Number(Math.min(Math.max(value, -180), 180).toFixed(6));
}

function mapWeatherContext(response: WeatherContextResponse): CreationWeatherContext {
  return {
    weather: response.weatherCode || response.weatherLabel,
    timeOfDay: response.timeOfDayCode || response.timeOfDayLabel,
    location: response.locationName,
  };
}

function getCachedWeatherContext(): CreationWeatherContext | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const raw = window.localStorage.getItem(CACHE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed: CachedCreationWeather = JSON.parse(raw);
    if (parsed.expiresAt > Date.now() && parsed.payload) {
      return parsed.payload;
    }
  } catch {
    window.localStorage.removeItem(CACHE_KEY);
  }

  return null;
}

function saveCachedWeatherContext(payload: CreationWeatherContext): void {
  if (typeof window === 'undefined') {
    return;
  }

  const cached: CachedCreationWeather = {
    payload,
    expiresAt: Date.now() + CACHE_TTL_MS,
  };

  window.localStorage.setItem(CACHE_KEY, JSON.stringify(cached));
}

function acquirePosition(timeoutMs = POSITION_TIMEOUT_MS): Promise<GeolocationPosition | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve(null);
      return;
    }

    let settled = false;
    const settle = (value: GeolocationPosition | null) => {
      if (!settled) {
        settled = true;
        resolve(value);
      }
    };

    const timer = window.setTimeout(() => {
      settle(null);
    }, timeoutMs);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        window.clearTimeout(timer);
        settle(position);
      },
      () => {
        window.clearTimeout(timer);
        settle(null);
      },
      {
        enableHighAccuracy: false,
        timeout: timeoutMs,
        maximumAge: 5 * 60 * 1000,
      },
    );
  });
}

export async function getCreationWeatherContext(
  options: {
    forceRefresh?: boolean;
    lang?: 'zh' | 'en';
    provider?: 'auto' | 'weatherapi' | 'openweather';
  } = {},
): Promise<CreationWeatherContext | null> {
  if (!options.forceRefresh) {
    const cached = getCachedWeatherContext();
    if (cached) {
      return cached;
    }
  }

  if (inFlightRequest) {
    return inFlightRequest;
  }

  inFlightRequest = (async () => {
    try {
      const position = await acquirePosition();
      if (!position) {
        return null;
      }

      const latitude = clampLocationNumber(position.coords.latitude);
      const longitude = clampLocationNumber(position.coords.longitude);

      const response = await metaApi.getWeatherContext(latitude, longitude, {
        lang: options.lang || 'zh',
        provider: options.provider || 'auto',
      });

      const mapped = mapWeatherContext(response);
      saveCachedWeatherContext(mapped);
      return mapped;
    } catch (error) {
      if (!(error instanceof ApiError) && import.meta.env.DEV) {
        console.error('天气上下文获取失败（非阻塞）', error);
      }
      return null;
    } finally {
      inFlightRequest = null;
    }
  })();

  return inFlightRequest;
}

export function clearCreationWeatherContextCache(): void {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.removeItem(CACHE_KEY);
}
