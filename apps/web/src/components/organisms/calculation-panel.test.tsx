import { render, screen } from "@testing-library/react";
import { workspaceFixture } from "@/test/fixtures";
import { CalculationPanel } from "./calculation-panel";

describe("CalculationPanel", () => {
  it("mostra todos os passos e os totais", () => {
    render(<CalculationPanel {...workspaceFixture} />);
    expect(screen.getAllByRole("row")).toHaveLength(4);
    expect(screen.getByRole("rowheader", { name: /Preço unitário vigente/ })).toBeInTheDocument();
    expect(screen.getByText("R$ 1.000,00")).toBeInTheDocument();
    expect(screen.getByText("R$ 1.125,00")).toBeInTheDocument();
    expect(screen.getByText("+R$ 125,00")).toBeInTheDocument();
  });
});
