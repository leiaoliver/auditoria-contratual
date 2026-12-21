import { render, screen } from "@testing-library/react";
import { workspaceFixture } from "@/test/fixtures";
import { ClausePanel } from "./clause-panel";

describe("ClausePanel", () => {
  it("mostra a cláusula", () => {
    render(<ClausePanel clause={workspaceFixture.clause} />);
    expect(screen.getByText(/O preço unitário do item MAN-01/)).toBeInTheDocument();
  });

  it("sem cláusula, explica que não há", () => {
    render(<ClausePanel clause={null} />);
    expect(screen.getByText(/Nenhuma cláusula localizada/)).toBeInTheDocument();
  });
});
