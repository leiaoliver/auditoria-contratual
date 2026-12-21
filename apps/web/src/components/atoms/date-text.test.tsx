import { render, screen } from "@testing-library/react";
import { DateText } from "./date-text";

describe("DateText", () => {
  it("exibe DD/MM/AAAA mantendo a data ISO no atributo", () => {
    render(<DateText value="2025-03-15" />);
    expect(screen.getByText("15/03/2025")).toHaveAttribute("datetime", "2025-03-15");
  });

  it("sem data mostra um traço", () => {
    render(<DateText value={null} />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });
});
