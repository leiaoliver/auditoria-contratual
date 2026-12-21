import { render, screen } from "@testing-library/react";
import { Badge } from "./badge";

describe("Badge", () => {
  it("renderiza o rótulo", () => {
    render(<Badge variant="destructive">Divergência crítica</Badge>);
    expect(screen.getByText("Divergência crítica")).toBeInTheDocument();
  });

  it("vira link mantendo o visual com asChild", () => {
    render(
      <Badge variant="warning" asChild>
        <a href="/reviews">1 evento</a>
      </Badge>,
    );
    expect(screen.getByRole("link", { name: "1 evento" })).toHaveAttribute("href", "/reviews");
  });
});
