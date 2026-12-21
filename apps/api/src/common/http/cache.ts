/**
 * Respostas de GET com dados por usuário: só o navegador guarda (private) e
 * sempre revalida (no-cache). O Express gera ETag e responde 304 quando o
 * conteúdo não mudou.
 */
export const PRIVATE_REVALIDATE = 'private, no-cache';
