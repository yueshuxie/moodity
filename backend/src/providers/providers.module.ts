import { Module, Global } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { MusicProviderFactory } from './music-provider.factory';
import { SunoProvider } from './suno.provider';
import { UdioProvider } from './udio.provider';
import { MinimaxProvider } from './minimax.provider';
import { AceStepProvider } from './ace-step.provider';
import { MockProvider } from './mock.provider';
import { ResendMailService } from './resend-mail.service';
import { PromptBuilderService } from '../modules/music/services/prompt-builder.service';
import { LLMModule } from './llm/llm.module';

@Global()
@Module({
  imports: [ConfigModule, LLMModule],
  providers: [
    PromptBuilderService,
    SunoProvider,
    UdioProvider,
    MinimaxProvider,
    AceStepProvider,
    MockProvider,
    ResendMailService,
    MusicProviderFactory,
  ],
  exports: [
    PromptBuilderService,
    MusicProviderFactory,
    SunoProvider,
    UdioProvider,
    MinimaxProvider,
    AceStepProvider,
    MockProvider,
    ResendMailService,
  ],
})
export class ProvidersModule {}
