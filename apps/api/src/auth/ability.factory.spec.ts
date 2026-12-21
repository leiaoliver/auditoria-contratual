import { asSubject, defineAbilityFor, regionalFilter } from './ability.factory.js';

const auditorSul = { id: '1', name: 'A', role: 'AUDITOR' as const, regional: 'SUL' };
const viewerSul = { id: '2', name: 'V', role: 'VIEWER' as const, regional: 'SUL' };

describe('permissões', () => {
  it('auditor lê e decide só na própria regional', () => {
    const ability = defineAbilityFor(auditorSul);
    expect(ability.can('decide', asSubject('AuditException', { regional: 'SUL' }))).toBe(true);
    expect(ability.can('decide', asSubject('AuditException', { regional: 'NORDESTE' }))).toBe(false);
    expect(ability.can('read', asSubject('Contract', { regional: 'NORDESTE' }))).toBe(false);
  });

  it('leitor lê e pergunta, mas não decide nem revisa', () => {
    const ability = defineAbilityFor(viewerSul);
    expect(ability.can('read', 'AuditException')).toBe(true);
    expect(ability.can('ask', 'Contract')).toBe(true);
    expect(ability.can('decide', 'AuditException')).toBe(false);
    expect(ability.can('review', 'ContractEvent')).toBe(false);
  });

  it('o filtro de consulta usa a regional da regra', () => {
    expect(regionalFilter(defineAbilityFor(auditorSul), 'read', 'Contract')).toEqual({ regional: { in: ['SUL'] } });
  });

  it('sem regra para a ação, o filtro não casa com nenhum registro', () => {
    expect(regionalFilter(defineAbilityFor(viewerSul), 'decide', 'AuditException')).toEqual({ regional: { in: [] } });
  });
});
