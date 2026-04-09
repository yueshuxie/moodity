import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { BaseLLMProvider } from './base-llm.provider';

/**
 * DeepSeek LLM 提供者
 * 使用 DeepSeek Chat API 优化音乐 Prompt
 */
@Injectable()
export class DeepSeekProvider extends BaseLLMProvider {
  readonly name = 'deepseek';
  private client: AxiosInstance;
  private apiKey: string | undefined;

  constructor(private readonly configService: ConfigService) {
    super();
    this.apiKey = this.configService.get<string>('DEEPSEEK_API_KEY');
    const baseUrl = this.configService.get<string>('DEEPSEEK_BASE_URL', 'https://api.deepseek.com');

    this.client = axios.create({
      baseURL: baseUrl,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });
  }

  isAvailable(): boolean {
    return !!this.apiKey;
  }

  async generateLyrics(theme: string, style: string, emotion: string): Promise<string> {
    if (!this.isAvailable()) {
      throw new Error('DeepSeek API key not configured');
    }

    const systemPrompt = this.buildLyricsSystemPrompt();
    const userPrompt = `主题: ${theme}\n风格: ${style}\n情绪: ${emotion}\n\n请创作歌词:`;

    const response = await this.callLLM(systemPrompt, userPrompt);
    return response.content.trim();
  }

  protected async callLLM(systemPrompt: string, userPrompt: string): Promise<{ content: string }> {
    const response = await this.client.post(
      '/v1/chat/completions',
      {
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: 1000,
      },
      {
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
        },
      }
    );

    const data = response.data;
    return {
      content: data.choices[0]?.message?.content || '',
    };
  }

  private buildLyricsSystemPrompt(): string {
    return `你是一位专业的词曲作家。请根据给定的主题、风格和情绪创作歌词。

## 要求
1. 歌词应该押韵、有节奏感
2. 包含主歌(Verse)和副歌(Chorus)结构
3. 语言优美、有意境
4. 长度适中，适合一首3-4分钟的歌曲`;
  }

}
