import 'reflect-metadata';

import { ConfigService } from '@nestjs/config';

import { ZhipuLLMProvider } from '../src/providers/llm/zhipu.provider';
import type { MusicGenerationConfig } from '../src/providers/music-provider.interface';

const cases: Array<{ name: string; config: MusicGenerationConfig }> = [
  {
    name: 'summer-pop',
    config: {
      prompt: '请给我关于夏天的歌曲',
      style: 'pop',
      emotionTag: 'happy',
      tempo: 'medium',
      lyricLanguage: 'zh',
    },
  },
  {
    name: 'fly-higher',
    config: {
      prompt: '我要飞得更高',
      style: 'electronic',
      emotionTag: 'energetic',
      scenePreset: 'workout',
      tempo: 'fast',
      instruments: ['drums'],
      duration: 180,
      lyricLanguage: 'zh',
    },
  },
  {
    name: 'afraid-not-good-enough',
    config: {
      prompt: '很努力了，还是怕不够好',
      style: 'piano pop',
      emotionTag: 'anxious',
      tempo: 'medium',
      lyricLanguage: 'zh',
    },
  },
];

async function main() {
  const configService = new ConfigService(process.env);
  const provider = new ZhipuLLMProvider(configService);

  if (!provider.isAvailable()) {
    throw new Error('ZHIPU_API_KEY is not configured in the current environment');
  }

  for (const testCase of cases) {
    // Keep output compact and directly useful for prompt iteration.
    console.log(`\n=== ${testCase.name} ===`);
    try {
      const result = await provider.generateMinimaxPackageWithTrace(testCase.config);
      console.log(JSON.stringify(result, null, 2));
    } catch (error) {
      const runtimeProvider = provider as any;
      const systemPrompt = runtimeProvider.buildMinimaxPackageSystemPrompt();
      const userPrompt = runtimeProvider.buildMinimaxPackageUserPrompt(testCase.config);
      const raw = await runtimeProvider.callLLM(systemPrompt, userPrompt);

      console.log(
        JSON.stringify(
          {
            error: error instanceof Error ? error.message : String(error),
            rawOutput: raw?.content || '',
            input: {
              provider: 'zhipu',
              systemPrompt,
              userPrompt,
            },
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
