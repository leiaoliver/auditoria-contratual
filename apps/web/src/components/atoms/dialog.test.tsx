import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./dialog";

describe("Dialog", () => {
  it("abre pelo gatilho e fecha pelo botão Fechar", async () => {
    render(
      <Dialog>
        <DialogTrigger>Rejeitar</DialogTrigger>
        <DialogContent>
          <DialogTitle>Rejeitar alerta</DialogTitle>
          <DialogDescription>Informe o motivo.</DialogDescription>
        </DialogContent>
      </Dialog>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Rejeitar" }));
    expect(screen.getByRole("dialog", { name: "Rejeitar alerta" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
