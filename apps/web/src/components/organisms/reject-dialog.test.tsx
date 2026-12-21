import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RejectDialog } from "./reject-dialog";

describe("RejectDialog", () => {
  it("sem motivo e com comentário curto, mostra os erros e não envia", async () => {
    const action = jest.fn();
    render(<RejectDialog open onOpenChange={jest.fn()} action={action} />);
    await userEvent.type(screen.getByLabelText("Comentário"), "curto");
    await userEvent.click(screen.getByRole("button", { name: "Confirmar rejeição" }));

    expect(await screen.findByText("Escolha o motivo da rejeição.")).toBeInTheDocument();
    expect(screen.getByText("Explique o motivo em ao menos 10 caracteres.")).toBeInTheDocument();
    expect(screen.getByLabelText("Comentário")).toHaveValue("curto");
    expect(action).not.toHaveBeenCalled();
  });

  it("com motivo e comentário, envia a rejeição estruturada", async () => {
    const action = jest.fn().mockResolvedValue({ ok: true });
    render(<RejectDialog open onOpenChange={jest.fn()} action={action} />);
    await userEvent.selectOptions(screen.getByLabelText("Motivo"), "WITHIN_TOLERANCE");
    await userEvent.type(screen.getByLabelText("Comentário"), "Diferença dentro da tolerância.");
    await userEvent.click(screen.getByRole("button", { name: "Confirmar rejeição" }));

    const formData: FormData = action.mock.calls[0][1];
    expect(formData.get("outcome")).toBe("REJECTED");
    expect(formData.get("rejectionReason")).toBe("WITHIN_TOLERANCE");
    expect(formData.get("comment")).toBe("Diferença dentro da tolerância.");
  });

  it("mostra o erro devolvido pela API", async () => {
    const action = jest.fn().mockResolvedValue({ message: "A exceção já foi decidida." });
    render(<RejectDialog open onOpenChange={jest.fn()} action={action} />);
    await userEvent.selectOptions(screen.getByLabelText("Motivo"), "OTHER");
    await userEvent.type(screen.getByLabelText("Comentário"), "Motivo detalhado aqui.");
    await userEvent.click(screen.getByRole("button", { name: "Confirmar rejeição" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("A exceção já foi decidida.");
  });

  it("cancelar fecha sem enviar", async () => {
    const onClose = jest.fn();
    render(<RejectDialog open onOpenChange={onClose} action={jest.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onClose).toHaveBeenCalledWith(false);
  });
});
