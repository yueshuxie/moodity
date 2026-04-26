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

}
