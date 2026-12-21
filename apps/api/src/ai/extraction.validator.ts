import { missingDates } from './extraction.mapper.js';
import { extractionSchema, type ExtractionOutput } from './prompts/p1-extraction.js';

export type ValidatedExtraction =
  | { valid: true; output: ExtractionOutput }
  | { valid: false; error: string };

/**
 * Valida a saída do modelo antes de ela virar evento: precisa seguir o schema
 * e cada trecho_literal precisa existir no documento. Um trecho que não está
 * no texto é sinal de alucinação, e o revisor precisa saber disso.
 */
export function validateExtraction(output: unknown, documentText: string): ValidatedExtraction {
  const parsed = extractionSchema.safeParse(output);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    return { valid: false, error: `Resposta fora do schema: ${issues}` };
  }
  const normalize = (text: string) => text.replace(/\s+/g, ' ').trim();
  const haystack = normalize(documentText);
  const missing = parsed.data.eventos.filter((e) => !haystack.includes(normalize(e.trecho_literal)));
  if (missing.length > 0) {
    return {
      valid: false,
      error: `Trecho literal ausente do documento: ${missing.map((e) => `"${e.trecho_literal}"`).join(', ')}`,
    };
  }
  const incomplete = parsed.data.eventos
    .map((e) => ({ tipo: e.tipo, fields: missingDates(e) }))
    .filter((e) => e.fields.length > 0);
  if (incomplete.length > 0) {
    return {
      valid: false,
      error: `Evento sem a data que o torna efetivo: ${incomplete.map((e) => `${e.tipo} (${e.fields.join(', ')})`).join('; ')}`,
    };
  }
  return { valid: true, output: parsed.data };
}
