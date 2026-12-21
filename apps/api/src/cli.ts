import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { parseIsoDate, toIsoDate } from './common/domain/dates.js';
import { PipelineService } from './pipeline/pipeline.service.js';

/**
 * Processa a origem: ingestão, extração por IA e auditoria.
 *   pnpm api process                 (data de referência: hoje)
 *   pnpm api process -- 2025-08-01   (data de referência fixa, reprodutível)
 */
const app = await NestFactory.createApplicationContext(AppModule, { logger: ['log', 'warn', 'error'] });
try {
  const arg = process.argv[2];
  const referenceDate = arg ? parseIsoDate(arg) : toIsoDate(new Date());
  const summary = await app.get(PipelineService).run(referenceDate);
  console.log(JSON.stringify(summary, null, 2));
} finally {
  await app.close();
}
