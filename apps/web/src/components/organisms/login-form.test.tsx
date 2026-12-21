import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoginForm } from "./login-form";

describe("LoginForm", () => {
  it("envia e-mail e senha", async () => {
    const login = jest.fn().mockResolvedValue({});
    render(<LoginForm action={login} />);
    await userEvent.type(screen.getByLabelText("E-mail"), "auditora.sul@auditoria.local");
    await userEvent.type(screen.getByLabelText("Senha"), "senha123");
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() => expect(login).toHaveBeenCalled());
    const formData: FormData = login.mock.calls[0][1];
    expect(formData.get("email")).toBe("auditora.sul@auditoria.local");
    expect(formData.get("password")).toBe("senha123");
  });

  it("credencial inválida mostra o erro e mantém o e-mail", async () => {
    render(<LoginForm action={jest.fn().mockResolvedValue({ message: "Credenciais inválidas." })} />);
    await userEvent.type(screen.getByLabelText("E-mail"), "x@y.z");
    await userEvent.type(screen.getByLabelText("Senha"), "errada");
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Credenciais inválidas.");
    expect(screen.getByLabelText("E-mail")).toHaveValue("x@y.z");
  });
});
