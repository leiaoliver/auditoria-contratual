import { Inject, Injectable, Optional } from '@nestjs/common';
import type { AuditRule, CategoryPlugin, ExpectedValueAdjuster } from './rules/audit-rule.js';

/** Token do multi-provider: cada categoria se registra no AuditModule, sem tocar no núcleo. */
export const CATEGORY_PLUGINS = Symbol('CATEGORY_PLUGINS');

@Injectable()
export class CategoryRulesRegistry {
  private readonly plugins = new Map<string, CategoryPlugin>();

  constructor(@Optional() @Inject(CATEGORY_PLUGINS) plugins: CategoryPlugin[] = []) {
    for (const plugin of plugins) this.register(plugin);
  }

  register(plugin: CategoryPlugin): void {
    if (this.plugins.has(plugin.category)) {
      throw new Error(`Categoria registrada duas vezes: ${plugin.category}`);
    }
    this.plugins.set(plugin.category, plugin);
  }

  adjustersFor(category: string): readonly ExpectedValueAdjuster[] {
    return this.plugins.get(category)?.adjusters ?? [];
  }

  rulesFor(category: string): readonly AuditRule[] {
    return this.plugins.get(category)?.rules ?? [];
  }

  categories(): string[] {
    return [...this.plugins.keys()];
  }
}
