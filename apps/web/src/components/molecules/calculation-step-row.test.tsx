import { render, screen } from "@testing-library/react";
import { CalculationStepRow } from "./calculation-step-row";

const renderRow = (step: Parameters<typeof CalculationStepRow>[0]["step"]) =>
  render(
    <table>
      <tbody>
        <CalculationStepRow step={step} index={1} />
      </tbody>
    </table>,
  );

describe("CalculationStepRow", () => {
  it("mostra número, rótulo, detalhe e valor formatado", () => {
    renderRow({ label: "Valor medido", value: "1000.00", detail: "10 x 100.0000" });
    const row = screen.getByRole("row");
    expect(row).toHaveTextContent("02");
    expect(screen.getByRole("rowheader")).toHaveTextContent("Valor medido10 x 100.0000");
    expect(row).toHaveTextContent("1.000,00");
  });

  it("mantém fatores e preços como calculados", () => {
    renderRow({ label: "Fator do deflator", value: "0.969388" });
    expect(screen.getByText("0.969388")).toBeInTheDocument();
  });
});
