import { render, screen } from "@testing-library/react";
import { Money } from "./money";

describe("Money", () => {
  it("formata o decimal em reais", () => {
    render(<Money value="1125.00" />);
    expect(screen.getByText("R$ 1.125,00")).toBeInTheDocument();
  });

  it("diferença positiva aparece com sinal de mais", () => {
    render(<Money value="125.00" signed />);
    expect(screen.getByText("+R$ 125,00")).toBeInTheDocument();
  });

  it("sem valor mostra um traço", () => {
    render(<Money value={null} />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });
});
