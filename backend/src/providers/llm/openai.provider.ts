import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { BaseLLMProvider } from './base-llm.provider';

/**
 * OpenAI LLM 提供者
 * 使用 GPT-4 或 GPT-3.5 优化音乐 Prompt
 */
@Injectable()
export class OpenAILLMProvider extends BaseLLMProvider {
  readonly name = 'openai';
  private client: AxiosInstance;
  private apiKey: string | undefined;
  private model: string;

  constructor(private readonly configService: ConfigService) {
    super();
    this.apiKey = this.configService.get<string>('OPENAI_API_KEY');
    const baseUrl = this.configService.get<string>('OPENAI_BASE_URL', 'https://api.openai.com/v1');
    this.model = this.configService.get<string>('OPENAI_MODEL', 'gpt-4o-mini');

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
      throw new Error('OpenAI API key not configured');
    }

    const systemPrompt = this.buildLyricsSystemPrompt();
    const userPrompt = `Theme: ${theme}\nStyle: ${style}\nEmotion: ${emotion}\n\nPlease create lyrics:`;

    const response = await this.callLLM(systemPrompt, userPrompt);
    return response.content.trim();
  }

  protected async callLLM(systemPrompt: string, userPrompt: string): Promise<{ content: string }> {
    const response = await this.client.post(
      '/chat/completions',
      {
        model: this.model,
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
    return `You are a professional songwriter. Create lyrics based on the given theme, style, and emotion.

## Requirements
1. Lyrics should rhyme and have rhythm
2. Include Verse and Chorus structure
3. Beautiful and meaningful language
4. Appropriate length for a 3-4 minute song`;
  }

}
