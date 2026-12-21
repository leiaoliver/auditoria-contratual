import { Module } from '@nestjs/common';
import { ContractsCoreModule } from '../contracts/contracts-core.module.js';
import { AuditEngine } from './audit-engine.js';
import { AuditService } from './audit.service.js';
import { limpezaCategory } from './categories/limpeza.category.js';
import { CATEGORY_PLUGINS, CategoryRulesRegistry } from './category-registry.js';

/**
 * Registro das categorias. Para criar uma categoria: escreva o plugin em
 * categories/ e acrescente-o a esta lista. O motor não muda.
 */
const categoryPlugins = [limpezaCategory];

@Module({
  imports: [ContractsCoreModule],
  providers: [
    { provide: CATEGORY_PLUGINS, useValue: categoryPlugins },
    CategoryRulesRegistry,
    AuditEngine,
    AuditService,
  ],
  exports: [AuditService],
})
export class AuditModule {}
