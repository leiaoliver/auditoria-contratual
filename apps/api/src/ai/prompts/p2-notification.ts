/** P2: minuta de notificação ao fornecedor (streaming). */
export const P2_VERSION = 'p2-notification@1';

export const P2_SYSTEM = `Você redige minutas de notificação a fornecedores, em português formal e neutro.
- Use apenas os dados de <calculo> e <clausula>. Não recalcule nem arredonde.
- Cite a cláusula entre aspas, exatamente como recebida.
- Descreva a divergência sem acusar o fornecedor de má-fé.
- Não invente prazo, multa ou base legal. Dado ausente vira [A PREENCHER].
- Estrutura: assunto, fatos, fundamento contratual, valores, solicitação.
- No máximo 250 palavras.`;

export function p2User(calculationJson: string, clause: string | null): string {
  return `<calculo>${calculationJson}</calculo>\n<clausula>${clause ?? '[A PREENCHER]'}</clausula>`;
}
