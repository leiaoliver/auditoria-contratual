import { render, screen } from "@testing-library/react";
import { KpiStat } from "./kpi-stat";

describe("KpiStat", () => {
  it("mostra rótulo, valor e dica", () => {
    render(
      <dl>
        <KpiStat label="Saldo disponível" value="R$ 10,00" hint="de R$ 100,00" />
      </dl>,
    );
    expect(screen.getByText("Saldo disponível")).toBeInTheDocument();
    expect(screen.getByText("R$ 10,00")).toBeInTheDocument();
    expect(screen.getByText("de R$ 100,00")).toBeInTheDocument();
  });
});
