import { createCn } from "cn/config";

/**
 * Junta classes do Tailwind resolvendo conflitos (a última vence). Os tamanhos
 * de texto do tema são registrados para não serem confundidos com cores:
 * `text-caption text-destructive` mantém as duas classes.
 */
export const cn = createCn({
  extend: {
    classGroups: { "font-size": [{ text: ["caption", "body", "lead", "title", "heading", "display"] }] },
  },
});
