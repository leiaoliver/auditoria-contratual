import { render, screen } from "@testing-library/react";
import { EmptyState } from "./empty-state";

describe("EmptyState", () => {
  it("mostra a mensagem", () => {
    render(<EmptyState>Nada por aqui.</EmptyState>);
    expect(screen.getByText("Nada por aqui.")).toBeInTheDocument();
  });
});
