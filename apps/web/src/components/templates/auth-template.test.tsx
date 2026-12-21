import { render, screen } from "@testing-library/react";
import { AuthTemplate } from "./auth-template";

describe("AuthTemplate", () => {
  it("mostra título, subtítulo e o formulário", () => {
    render(
      <AuthTemplate title="Entrar" subtitle="Cockpit de auditoria">
        <form aria-label="login" />
      </AuthTemplate>,
    );
    expect(screen.getByRole("heading", { name: "Entrar" })).toBeInTheDocument();
    expect(screen.getByText("Cockpit de auditoria")).toBeInTheDocument();
    expect(screen.getByRole("form", { name: "login" })).toBeInTheDocument();
  });
});
