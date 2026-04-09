import { Module, Global } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LLMService } from './llm.service';
import { DeepSeekProvider } from './deepseek.provider';
import { OpenAILLMProvider } from './openai.provider';
import { ZhipuLLMProvider } from './zhipu.provider';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [LLMService, DeepSeekProvider, OpenAILLMProvider, ZhipuLLMProvider],
  exports: [LLMService, DeepSeekProvider, OpenAILLMProvider, ZhipuLLMProvider],
})
export class LLMModule {}
