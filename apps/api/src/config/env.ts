import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  JWT_SECRET: z.string().min(32, 'use ao menos 32 caracteres'),
  JWT_EXPIRES_IN_SECONDS: z.coerce.number().int().positive().default(28800),
  SLA_TARGET_PCT: z.coerce.number().positive().max(100).default(98),
  BULLETIN_TOLERANCE_DAYS: z.coerce.number().int().nonnegative().default(30),
  AI_PROVIDER: z.enum(['mock', 'gemini']).default('mock'),
  GEMINI_MODEL: z.string().default('gemini-3.8-flash'),
  GOOGLE_CLOUD_PROJECT: z.string().optional(),
  GOOGLE_CLOUD_LOCATION: z.string().default('global'),
  GEMINI_API_KEY: z.string().optional(),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(20000),
  MOCK_AI_STREAM_MS: z.coerce.number().int().nonnegative().default(5500),
});

export type Env = z.infer<typeof envSchema>;

/** Valida as variáveis de ambiente na subida: a API não inicia com configuração inválida. */
export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Variáveis de ambiente inválidas: ${issues}`);
  }
  return result.data;
}
