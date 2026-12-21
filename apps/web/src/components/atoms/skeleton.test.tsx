import { render } from "@testing-library/react";
import { Skeleton } from "./skeleton";

describe("Skeleton", () => {
  it("renderiza o bloco de carregamento", () => {
    const { container } = render(<Skeleton className="h-4" />);
    expect(container.querySelector('[data-slot="skeleton"]')).toBeInTheDocument();
  });
});
