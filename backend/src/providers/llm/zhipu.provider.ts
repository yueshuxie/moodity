import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { LLMResponse } from './llm-provider.interface';
import { BaseLLMProvider } from './base-llm.provider';

/**
 * 智谱 GLM LLM 提供者
 * 使用 GLM-4-Flash（免费版）优化音乐 Prompt
 */
@Injectable()
export class ZhipuLLMProvider extends BaseLLMProvider {
  readonly name = 'zhipu';
  private client: AxiosInstance;
  private apiKey: string | undefined;

  constructor(private readonly configService: ConfigService) {
    super();
    this.apiKey = this.configService.get<string>('ZHIPU_API_KEY');
    const baseUrl = this.configService.get<string>('ZHIPU_BASE_URL', 'https://open.bigmodel.cn/api/paas/v4');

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

  protected async callLLM(systemPrompt: string, userPrompt: string): Promise<LLMResponse> {
    // 智谱 API 使用 JWT token 认证
    const response = await this.client.post(
      '/chat/completions',
      {
        model: 'glm-4-flash', // 免费模型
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
      usage: {
        promptTokens: data.usage?.prompt_tokens || 0,
        completionTokens: data.usage?.completion_tokens || 0,
        totalTokens: data.usage?.total_tokens || 0,
      },
    };
  }

}
