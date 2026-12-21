import { addDays, isBetween, parseBrDate, parseIsoDate, toDbDate, toIsoDate } from './dates.js';

describe('datas de negócio', () => {
  it('converte DD/MM/YYYY para ISO', () => {
    expect(parseBrDate('31/12/2025')).toBe('2025-12-31');
    expect(parseBrDate(' 01/02/2025 ')).toBe('2025-02-01');
  });

  it('recusa formato errado e data inexistente', () => {
    expect(() => parseBrDate('2025-12-31')).toThrow(/DD\/MM\/YYYY/);
    expect(() => parseBrDate('31/02/2025')).toThrow(/inexistente/);
    expect(() => parseIsoDate('2025-02-30')).toThrow(/inexistente/);
  });

  it('não desloca o dia em nenhum fuso: o Date do banco é lido em UTC', () => {
    const fromDb = toDbDate('2025-12-31');
    expect(toIsoDate(fromDb)).toBe('2025-12-31');
    expect(fromDb.toISOString()).toBe('2025-12-31T00:00:00.000Z');
  });

  it('soma dias atravessando mês e ano', () => {
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01');
    expect(addDays('2025-03-01', -1)).toBe('2025-02-28');
  });

  it('isBetween é inclusivo e aceita fim aberto', () => {
    expect(isBetween('2025-05-01', '2025-05-01', '2025-05-31')).toBe(true);
    expect(isBetween('2025-05-31', '2025-05-01', '2025-05-31')).toBe(true);
    expect(isBetween('2025-06-01', '2025-05-01', '2025-05-31')).toBe(false);
    expect(isBetween('2099-01-01', '2025-05-01', null)).toBe(true);
  });
});
