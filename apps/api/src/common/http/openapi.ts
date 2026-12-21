import { z } from 'zod';

/** Schema Zod como schema OpenAPI 3.0, para documentar respostas no Swagger. */
export function openApi(schema: z.ZodType): Record<string, unknown> {
  return z.toJSONSchema(schema, { target: 'openapi-3.0', unrepresentable: 'any' }) as Record<string, unknown>;
}
