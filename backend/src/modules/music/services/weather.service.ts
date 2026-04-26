import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosError } from 'axios';

interface WeatherProviderResponse {
  provider: WeatherProvider;
  weatherCode: string;
  weatherLabel: string;
  weatherDescription: string;
  weatherIcon: string;
  temperatureC?: number;
  locationName: string;
  latitude: number;
  longitude: number;
  timeOfDayCode: 'morning' | 'afternoon' | 'evening' | 'late_night';
  timeOfDayLabel: string;
  isFallback: boolean;
}

type WeatherProvider = 'weatherapi' | 'openweather';
type RequestedProvider = WeatherProvider | 'auto';

interface CachedWeatherContext {
  expiresAt: number;
  payload: WeatherProviderResponse;
}

interface WeatherApiQuery {
  lat: number;
  lon: number;
  lang?: 'zh' | 'en';
}

interface GeoPosition {
  lat: number;
  lon: number;
}

interface WeatherApiConfig {
  timeoutMs: number;
  cacheTtlMs: number;
  preferredProvider: RequestedProvider;
  fallbackToMock: boolean;
}

interface WeatherMapResult {
  weatherCode: string;
  weatherLabel: string;
  weatherDescription: string;
  weatherIcon: string;
}

@Injectable()
export class WeatherService {
  private readonly logger = new Logger(WeatherService.name);
  private readonly cache = new Map<string, CachedWeatherContext>();

  constructor(private readonly configService: ConfigService) {}

  async getWeatherContext(
    query: WeatherApiQuery,
    lang: 'zh' | 'en' = 'zh',
    providerOverride?: RequestedProvider,
  ): Promise<WeatherProviderResponse> {
    const { lat, lon } = this.normalizeCoordinates(query.lat, query.lon);
    const cacheKey = this.buildCacheKey(lat, lon, query.lang);
    const config = this.getConfig();

    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return {
        ...cached.payload,
        latitude: lat,
        longitude: lon,
      };
    }

    const preferred = providerOverride || config.preferredProvider;
    const providers = this.resolveProviders(preferred);

    let lastError = '';

    for (const provider of providers) {
      try {
        const payload = await this.fetchWeatherFromProvider(
          provider,
          { lat, lon },
          lang,
          config,
        );
        this.cache.set(cacheKey, {
          expiresAt: Date.now() + config.cacheTtlMs,
          payload,
        });

        return {
          ...payload,
          latitude: lat,
          longitude: lon,
          provider,
          isFallback: false,
        };
      } catch (error: unknown) {
        const message = this.formatError(error);
        lastError = message;
        this.logger.warn(`Weather API [${provider}] failed: ${message}`);
      }
    }

    if (!config.fallbackToMock) {
      throw new BadRequestException(`天气源请求失败：${lastError || '未知错误'}`);
    }

    return this.getMockedWeather(lat, lon, lang, `API provider failed: ${lastError || '未知错误'}`);
  }

  private resolveProviders(preferred: RequestedProvider): WeatherProvider[] {
    if (preferred === 'weatherapi') {
      return ['weatherapi', 'openweather'];
    }
    if (preferred === 'openweather') {
      return ['openweather', 'weatherapi'];
    }
    return ['weatherapi', 'openweather'];
  }

  private async fetchWeatherFromProvider(
    provider: WeatherProvider,
    position: GeoPosition,
    lang: 'zh' | 'en',
    config: WeatherApiConfig,
  ): Promise<WeatherProviderResponse> {
    const baseResult = this.getBaseWeatherResult(position.lat, position.lon, lang);

    if (provider === 'weatherapi') {
      const apiKey = this.configService.get<string>('WEATHERAPI_API_KEY');
      if (!apiKey) {
        throw new BadRequestException('WEATHERAPI_API_KEY 未配置');
      }

      const weatherUrl = this.configService.get<string>(
        'WEATHERAPI_API_URL',
        'https://api.weatherapi.com/v1/current.json',
      );
      const response = await axios.get<{
        location: { name: string; country?: string; localtime?: string };
        current: {
          temp_c?: number;
          condition: { text: string; icon?: string; code?: number };
        };
      }>(
        weatherUrl,
        {
          params: {
            key: apiKey,
            q: `${position.lat},${position.lon}`,
            lang,
            aqi: 'no',
          },
          timeout: config.timeoutMs,
        },
      );

      const current = response.data.current;
      const location = response.data.location;
      const now = location.localtime
        ? new Date(location.localtime)
        : new Date();

      const providerResult: WeatherMapResult = this.mapWeatherCode(
        current.condition?.text || '',
        current.condition?.code || 0,
      );

      return {
        provider,
        weatherCode: providerResult.weatherCode,
        weatherLabel: providerResult.weatherLabel,
        weatherDescription: current.condition?.text || providerResult.weatherLabel,
        weatherIcon: this.getIconByWeatherCode(current.condition?.text || ''),
        temperatureC: typeof current.temp_c === 'number' ? current.temp_c : undefined,
        locationName: this.normalizeLocationName(location.name, location.country, lang),
        latitude: position.lat,
        longitude: position.lon,
        timeOfDayCode: baseResult.timeOfDayCode,
        timeOfDayLabel: baseResult.timeOfDayLabel,
        isFallback: false,
      };
    }

    const apiKey = this.configService.get<string>('OPENWEATHERMAP_API_KEY');
    if (!apiKey) {
      throw new BadRequestException('OPENWEATHERMAP_API_KEY 未配置');
    }

    const weatherUrl = this.configService.get<string>(
      'OPENWEATHERMAP_API_URL',
      'https://api.openweathermap.org/data/2.5/weather',
    );
    const response = await axios.get<{
      weather: Array<{ main?: string; description?: string; icon?: string }>;
      main?: { temp?: number };
      timezone?: number;
      dt?: number;
      name?: string;
      sys?: { country?: string };
    }>(
      weatherUrl,
      {
        params: {
          lat: position.lat,
          lon: position.lon,
          appid: apiKey,
          units: 'metric',
          lang,
        },
        timeout: config.timeoutMs,
      },
    );

    const main = response.data.weather?.[0]?.main || 'Clouds';
    const description = response.data.weather?.[0]?.description || main;
    const providerResult: WeatherMapResult = this.mapWeatherCode(main, undefined, 'openweather');
    const localDt = response.data.dt
      ? response.data.dt + (response.data.timezone || 0)
      : Math.floor(Date.now() / 1000);
    const localTime = new Date(localDt * 1000);

    return {
      provider,
      weatherCode: providerResult.weatherCode,
      weatherLabel: providerResult.weatherLabel,
      weatherDescription: description,
      weatherIcon: this.getIconByWeatherCode(`${main}-${description}`),
      temperatureC: typeof response.data.main?.temp === 'number'
        ? response.data.main.temp
        : undefined,
      locationName: this.normalizeLocationName(
        response.data.name || `${position.lat.toFixed(3)},${position.lon.toFixed(3)}`,
        response.data.sys?.country,
        lang,
      ),
      latitude: position.lat,
      longitude: position.lon,
      timeOfDayCode: this.timeOfDayByHour(localTime.getHours()),
      timeOfDayLabel: this.timeOfDayLabel(this.timeOfDayByHour(localTime.getHours()), lang),
      isFallback: false,
    };
  }

  private normalizeCoordinates(lat: number, lon: number): GeoPosition {
    const normalizedLat = Number(lat);
    const normalizedLon = Number(lon);
    if (
      Number.isNaN(normalizedLat) ||
      Number.isNaN(normalizedLon) ||
      normalizedLat < -90 ||
      normalizedLat > 90 ||
      normalizedLon < -180 ||
      normalizedLon > 180
    ) {
      throw new BadRequestException('经纬度参数无效');
    }

    return {
      lat: Number(normalizedLat.toFixed(4)),
      lon: Number(normalizedLon.toFixed(4)),
    };
  }

  private getConfig(): WeatherApiConfig {
    return {
      timeoutMs: Number(this.configService.get<number>('WEATHER_PROXY_TIMEOUT_MS', 8000)),
      cacheTtlMs: Number(this.configService.get<number>('WEATHER_CACHE_TTL_MS', 600000)),
      preferredProvider: this.configService.get<string>('WEATHER_PROVIDER', 'auto') as RequestedProvider,
      fallbackToMock: this.configService.get<string>('WEATHER_FALLBACK_TO_MOCK', 'true') !== 'false',
    };
  }

  private getBaseWeatherResult(_lat: number, _lon: number, lang: 'zh' | 'en') {
    const now = new Date();
    const utcOffsetHour = now.getHours();
    const timeOfDayCode = this.timeOfDayByHour(utcOffsetHour);
    return {
      timeOfDayCode,
      timeOfDayLabel: this.timeOfDayLabel(timeOfDayCode, lang),
    };
  }

  private getMockedWeather(
    lat: number,
    lon: number,
    lang: 'zh' | 'en',
    _reason: string,
  ): WeatherProviderResponse {
    const hour = new Date().getHours();
    const timeOfDayCode = this.timeOfDayByHour(hour);
    const weatherCode = this.timeWeatherFallbackByHour(hour);
    return {
      provider: 'weatherapi',
      weatherCode,
      weatherLabel: lang === 'en' ? this.weatherLabel(weatherCode, 'en') : this.weatherLabel(weatherCode, 'zh'),
      weatherDescription: this.timeOfDayLabel(timeOfDayCode, lang),
      weatherIcon: this.getIconByWeatherCode(weatherCode),
      temperatureC: undefined,
      locationName: `${lat.toFixed(3)}, ${lon.toFixed(3)}`,
      latitude: lat,
      longitude: lon,
      timeOfDayCode,
      timeOfDayLabel: this.timeOfDayLabel(timeOfDayCode, lang),
      isFallback: true,
    };
  }

  private mapWeatherCode(
    raw: string,
    rawCode?: number,
    source: 'weatherapi' | 'openweather' = 'weatherapi',
  ): WeatherMapResult {
    const normalized = raw.toLowerCase();

    if (source === 'openweather') {
      if (['thunderstorm', 'drizzle', 'rain'].includes(normalized)) {
        return {
          weatherCode: 'rainy',
          weatherLabel: '雨天',
          weatherDescription: raw,
          weatherIcon: '☔',
        };
      }
      if (normalized.includes('snow')) {
        return {
          weatherCode: 'snowy',
          weatherLabel: '雪天',
          weatherDescription: raw,
          weatherIcon: '❄️',
        };
      }
      if (normalized.includes('clear')) {
        return {
          weatherCode: 'sunny',
          weatherLabel: '晴天',
          weatherDescription: raw,
          weatherIcon: '☀️',
        };
      }
      return {
        weatherCode: 'cloudy',
        weatherLabel: '阴天',
        weatherDescription: raw,
        weatherIcon: '☁️',
      };
    }

    if (rawCode) {
      const id = Math.floor(rawCode / 100);
      if (id === 5 || id === 2 || id === 3) {
        return {
          weatherCode: 'rainy',
          weatherLabel: '雨天',
          weatherDescription: raw,
          weatherIcon: '☔',
        };
      }
      if (id === 6) {
        return {
          weatherCode: 'snowy',
          weatherLabel: '雪天',
          weatherDescription: raw,
          weatherIcon: '❄️',
        };
      }
    }

    if (normalized.includes('rain') || normalized.includes('雷') || normalized.includes('雨')) {
      return {
        weatherCode: 'rainy',
        weatherLabel: '雨天',
        weatherDescription: raw,
        weatherIcon: '☔',
      };
    }
    if (normalized.includes('sun') || normalized.includes('晴') || normalized.includes('sunny')) {
      return {
        weatherCode: 'sunny',
        weatherLabel: '晴天',
        weatherDescription: raw,
        weatherIcon: '☀️',
      };
    }
    if (normalized.includes('cloud') || normalized.includes('阴') || normalized.includes('多云')) {
      return {
        weatherCode: 'cloudy',
        weatherLabel: '阴天',
        weatherDescription: raw,
        weatherIcon: '☁️',
      };
    }
    if (normalized.includes('snow') || normalized.includes('雪')) {
      return {
        weatherCode: 'snowy',
        weatherLabel: '雪天',
        weatherDescription: raw,
        weatherIcon: '❄️',
      };
    }

    return {
      weatherCode: 'cloudy',
      weatherLabel: '阴天',
      weatherDescription: raw || '天气',
      weatherIcon: '☁️',
    };
  }

  private timeOfDayByHour(hour: number): 'morning' | 'afternoon' | 'evening' | 'late_night' {
    if (hour >= 5 && hour < 12) {
      return 'morning';
    }
    if (hour >= 12 && hour < 16) {
      return 'afternoon';
    }
    if (hour >= 16 && hour < 21) {
      return 'evening';
    }
    return 'late_night';
  }

  private timeOfDayLabel(code: 'morning' | 'afternoon' | 'evening' | 'late_night', lang: 'zh' | 'en') {
    if (lang === 'en') {
      const map: Record<typeof code, string> = {
        morning: 'Morning',
        afternoon: 'Afternoon',
        evening: 'Evening',
        late_night: 'Late Night',
      };
      return map[code];
    }

    const map: Record<typeof code, string> = {
      morning: '早晨',
      afternoon: '午后',
      evening: '黄昏',
      late_night: '深夜',
    };
    return map[code];
  }

  private weatherLabel(code: 'sunny' | 'rainy' | 'cloudy' | 'snowy', lang: 'zh' | 'en') {
    if (lang === 'en') {
      return {
        sunny: 'Sunny',
        rainy: 'Rainy',
        cloudy: 'Cloudy',
        snowy: 'Snowy',
      }[code];
    }

    return {
      sunny: '晴天',
      rainy: '雨天',
      cloudy: '阴天',
      snowy: '雪天',
    }[code];
  }

  private timeWeatherFallbackByHour(hour: number): 'sunny' | 'rainy' | 'cloudy' | 'snowy' {
    if (hour >= 6 && hour < 17) return 'sunny';
    if (hour >= 17 && hour < 23) return 'cloudy';
    if (hour >= 23 || hour < 5) return 'rainy';
    return 'cloudy';
  }

  private normalizeLocationName(name: string, country?: string, lang: 'zh' | 'en' = 'zh'): string {
    const normalizedName = name?.trim();
    if (!normalizedName) {
      return lang === 'en' ? 'Unknown Location' : '未知位置';
    }
    if (!country) {
      return normalizedName;
    }
    return `${normalizedName}, ${country}`;
  }

  private getIconByWeatherCode(raw: string) {
    if (!raw) {
      return '🌤️';
    }
    const lower = raw.toLowerCase();
    if (lower.includes('rain') || lower.includes('rainy') || lower.includes('drizzle') || lower.includes('shower')) {
      return '🌧️';
    }
    if (lower.includes('snow') || lower.includes('snowy')) {
      return '❄️';
    }
    if (lower.includes('sun') || lower.includes('clear') || lower.includes('晴')) {
      return '☀️';
    }
    return '☁️';
  }

  private buildCacheKey(lat: number, lon: number, lang?: 'zh' | 'en') {
    const precisionLat = lat.toFixed(2);
    const precisionLon = lon.toFixed(2);
    return `${precisionLat},${precisionLon},${lang || 'zh'}`;
  }

  private formatError(error: unknown): string {
    if (error instanceof AxiosError && error.response?.data) {
      return `${error.message}${JSON.stringify(error.response.data)}`;
    }
    if (error instanceof Error) {
      return error.message;
    }
    return String(error);
  }
}
