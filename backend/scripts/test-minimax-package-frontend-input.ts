import 'reflect-metadata';

import { ConfigService } from '@nestjs/config';

import { DEFAULT_MOOD_SCENE_SEEDS } from '../src/common/constants/mood-scene.constants';
import { ZhipuLLMProvider } from '../src/providers/llm/zhipu.provider';
import type { MusicGenerationConfig } from '../src/providers/music-provider.interface';

interface FrontendGenerationPayload {
  prompt: string;
  moodSceneId?: string;
  emotionTag?: string;
  scenePreset?: string;
  advancedConfig?: Partial<MusicGenerationConfig>;
}

const cases: Array<{
  name: string;
  moodSceneCode: string;
  moodText: string;
  weatherOverride?: Pick<MusicGenerationConfig, 'weather' | 'timeOfDay' | 'location'>;
  explicitLyricLanguage?: MusicGenerationConfig['lyricLanguage'];
}> = [
  {
    name: 'missing-someone-selected',
    moodSceneCode: 'missing-someone',
    moodText: '分手后还是会想起他',
  },
  {
    name: 'workout-energy-selected',
    moodSceneCode: 'workout-energy',
    moodText: '我要飞得更高',
  },
  {
    name: 'workout-energy-explicit-english',
    moodSceneCode: 'workout-energy',
    moodText: '我要飞得更高',
    explicitLyricLanguage: 'en',
  },
  {
    name: 'rainy-melancholy-with-weather',
    moodSceneCode: 'rainy-melancholy',
    moodText: '窗外的雨越下越大，心事也跟着醒了',
    weatherOverride: {
      weather: 'rainy',
      timeOfDay: 'evening',
      location: 'Shanghai',
    },
  },
];

function findMoodScene(code: string) {
  const moodScene = DEFAULT_MOOD_SCENE_SEEDS.find((item) => item.code === code);
  if (!moodScene) {
    throw new Error(`Unknown mood scene code: ${code}`);
  }
  return moodScene;
}

function buildFrontendPayload(testCase: (typeof cases)[number]): FrontendGenerationPayload {
  const moodScene = findMoodScene(testCase.moodSceneCode);

  return {
    prompt: testCase.moodText,
    moodSceneId: moodScene.code,
    emotionTag: moodScene.defaults.emotionType,
    scenePreset: moodScene.defaults.scenePreset,
    advancedConfig: {
      style: moodScene.defaults.style,
      instruments: moodScene.defaults.instruments,
      tempo: moodScene.defaults.tempo as MusicGenerationConfig['tempo'],
      duration: moodScene.defaults.duration,
      weather: testCase.weatherOverride?.weather || moodScene.defaults.weather,
      timeOfDay: testCase.weatherOverride?.timeOfDay || moodScene.defaults.timeOfDay,
      location: testCase.weatherOverride?.location || moodScene.defaults.location,
      lyricLanguage: testCase.explicitLyricLanguage,
    },
  };
}

function resolveForLLM(payload: FrontendGenerationPayload): MusicGenerationConfig {
  const moodScene = payload.moodSceneId ? findMoodScene(payload.moodSceneId) : null;
  const explicitLyricLanguage = payload.advancedConfig?.lyricLanguage;
  const lyricLanguage =
    explicitLyricLanguage ||
    (/[\u4e00-\u9fff]/.test(payload.prompt)
      ? 'zh'
      : moodScene?.defaults.lyricLanguage);

  return {
    prompt: payload.prompt,
    emotionTag: payload.emotionTag || moodScene?.defaults.emotionType,
    scenePreset: payload.scenePreset || moodScene?.defaults.scenePreset,
    style: payload.advancedConfig?.style || moodScene?.defaults.style,
    instruments: payload.advancedConfig?.instruments || moodScene?.defaults.instruments,
    tempo: payload.advancedConfig?.tempo || (moodScene?.defaults.tempo as MusicGenerationConfig['tempo']),
    duration: payload.advancedConfig?.duration || moodScene?.defaults.duration,
    weather: payload.advancedConfig?.weather || moodScene?.defaults.weather,
    timeOfDay: payload.advancedConfig?.timeOfDay || moodScene?.defaults.timeOfDay,
    location: payload.advancedConfig?.location || moodScene?.defaults.location,
    activity: payload.advancedConfig?.activity || moodScene?.defaults.activity,
    lyricLanguage,
    ...(moodScene?.musicParams || {}),
  };
}

async function main() {
  const configService = new ConfigService(process.env);
  const provider = new ZhipuLLMProvider(configService);
  const runtimeProvider = provider as unknown as {
    buildMinimaxPackageSystemPrompt(): string;
    buildMinimaxPackageUserPrompt(config: MusicGenerationConfig): string;
  };

  if (!provider.isAvailable()) {
    throw new Error('ZHIPU_API_KEY is not configured in the current environment');
  }

  for (const testCase of cases) {
    const frontendPayload = buildFrontendPayload(testCase);
    const llmConfig = resolveForLLM(frontendPayload);
    const systemPrompt = runtimeProvider.buildMinimaxPackageSystemPrompt();
    const userPrompt = runtimeProvider.buildMinimaxPackageUserPrompt(llmConfig);

    console.log(`\n=== ${testCase.name} ===`);
    try {
      console.log(
        JSON.stringify(
          {
            frontendPayload,
            llmConfig,
            llmInput: {
              provider: 'zhipu',
              systemPrompt,
              userPrompt,
            },
            llmOutput: (await provider.generateMinimaxPackageWithTrace(llmConfig)).output,
          },
          null,
          2,
        ),
      );
    } catch (error) {
      const raw = await (provider as any).callLLM(systemPrompt, userPrompt);
      console.log(
        JSON.stringify(
          {
            frontendPayload,
            llmConfig,
            llmInput: {
              provider: 'zhipu',
              systemPrompt,
              userPrompt,
            },
            error: error instanceof Error ? error.message : String(error),
            rawOutput: raw?.content || '',
          },
          null,
          2,
        ),
      );
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
