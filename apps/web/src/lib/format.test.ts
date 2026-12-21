import { formatDate, formatMoney, formatStepValue, moneySign } from "./format";

describe("formatMoney", () => {
  it.each([
    ["1125.00", "R$ 1.125,00"],
    ["49440", "R$ 49.440,00"],
    ["0.5", "R$ 0,50"],
    ["-125.00", "−R$ 125,00"],
    ["-0.00", "R$ 0,00"],
    ["1234567.891", "R$ 1.234.567,89"],
  ])("%s vira %s", (input, expected) => {
    expect(formatMoney(input)).toBe(expected);
  });

  it("sem símbolo, para colunas de tabela", () => {
    expect(formatMoney("10800.00", { withSymbol: false })).toBe("10.800,00");
  });

  it("devolve o texto original se não for decimal", () => {
    expect(formatMoney("abc")).toBe("abc");
  });
});

describe("moneySign", () => {
  it.each([
    ["125.00", 1],
    ["-125.00", -1],
    ["0.00", 0],
    ["-0", 0],
  ])("%s tem sinal %i", (input, expected) => {
    expect(moneySign(input)).toBe(expected);
  });
});

describe("formatDate", () => {
  it("reordena a data sem passar por Date (sem deslocamento de fuso)", () => {
    expect(formatDate("2025-12-31")).toBe("31/12/2025");
  });
});

describe("formatStepValue", () => {
  it.each([
    ["2025-03-15", "15/03/2025"],
    ["1125.00", "1.125,00"],
    ["100.0000", "100.0000"],
    ["95.00%", "95.00%"],
    ["0.969388", "0.969388"],
  ])("%s é exibido como %s", (input, expected) => {
    expect(formatStepValue(input)).toBe(expected);
  });
});
