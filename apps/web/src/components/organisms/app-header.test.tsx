import { render, screen } from "@testing-library/react";
import { AppHeader } from "./app-header";

describe("AppHeader", () => {
  it("mostra a navegação, o usuário e o botão de sair", () => {
    render(<AppHeader user={{ name: "Auditora Sul", role: "AUDITOR", regional: "SUL" }} section="reviews" logoutAction={jest.fn()} />);
    expect(screen.getByRole("link", { name: "Revisão de eventos" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Fila de exceções" })).toHaveAttribute("href", "/exceptions");
    expect(screen.getByText("Regional SUL")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sair" })).toBeInTheDocument();
  });
});
