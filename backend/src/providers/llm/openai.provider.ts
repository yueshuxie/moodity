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

}
