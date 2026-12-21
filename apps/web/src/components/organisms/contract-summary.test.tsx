import { render, screen } from "@testing-library/react";
import { contractFixture } from "@/test/fixtures";
import { ContractSummary } from "./contract-summary";

describe("ContractSummary", () => {
  it("mostra contrato, saldo e situação", () => {
    render(<ContractSummary contract={contractFixture} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("CT-001 · Manutenção");
    expect(screen.getByText("R$ 50.000,00")).toBeInTheDocument();
    expect(screen.getByText("R$ 560,00")).toBeInTheDocument();
    expect(screen.getByText("Vencido")).toBeInTheDocument();
  });

  it("avisa dos eventos aguardando revisão com link para a fila", () => {
    render(<ContractSummary contract={contractFixture} />);
    expect(screen.getByRole("link", { name: "1 evento(s) aguardando revisão" })).toHaveAttribute("href", "/reviews");
  });
});
