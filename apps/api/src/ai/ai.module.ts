import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { AiGateway } from './ai-gateway.js';
import { AI_PROVIDER, type AiProvider } from './ai-provider.js';
import { ExtractionService } from './extraction.service.js';
import { GeminiAiProvider } from './providers/gemini-ai.provider.js';
import { MockAiProvider } from './providers/mock-ai.provider.js';

@Module({
  providers: [
    {
      provide: AI_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): AiProvider =>
        config.get('AI_PROVIDER', { infer: true }) === 'gemini'
          ? new GeminiAiProvider({
              model: config.get('GEMINI_MODEL', { infer: true }),
              projectId: config.get('GOOGLE_CLOUD_PROJECT', { infer: true }),
              location: config.get('GOOGLE_CLOUD_LOCATION', { infer: true }),
              apiKey: config.get('GEMINI_API_KEY', { infer: true }),
            })
          : new MockAiProvider(config.get('MOCK_AI_STREAM_MS', { infer: true })),
    },
    AiGateway,
    ExtractionService,
  ],
  exports: [AiGateway, ExtractionService],
})
export class AiModule {}
