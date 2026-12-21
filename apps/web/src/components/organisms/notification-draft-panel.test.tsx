import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NotificationDraftPanel } from "./notification-draft-panel";

function streamResponse(chunks: string[]) {
  const encoder = new TextEncoder();
  let index = 0;
  return {
    ok: true,
    body: {
      getReader: () => ({
        read: async () =>
          index < chunks.length ? { done: false, value: encoder.encode(chunks[index++]) } : { done: true, value: undefined },
      }),
    },
  };
}

const completeDraft = () =>
  jest.fn().mockResolvedValue(streamResponse(['event: chunk\ndata: {"text":"Prezados, segue a notificação."}\n\nevent: done\ndata: {}\n\n']));

describe("NotificationDraftPanel", () => {
  it("enquanto a minuta não chega, a aprovação fica bloqueada", () => {
    global.fetch = jest.fn(() => new Promise(() => {})) as jest.Mock;
    render(<NotificationDraftPanel exceptionId="e1" canDecide decideAction={jest.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("Consultando a IA…");
    expect(screen.getByRole("button", { name: "Aprovar e Notificar" })).toBeDisabled();
    expect(global.fetch).toHaveBeenCalledWith("/api/exceptions/e1/notification-draft", expect.anything());
  });

  it("aprova enviando a minuta editada pelo auditor", async () => {
    global.fetch = completeDraft();
    const decide = jest.fn().mockResolvedValue({ ok: true });
    render(<NotificationDraftPanel exceptionId="e1" canDecide decideAction={decide} />);

    const textarea = await screen.findByDisplayValue("Prezados, segue a notificação.");
    await userEvent.type(textarea, " Att.");
    await userEvent.click(screen.getByRole("button", { name: "Aprovar e Notificar" }));

    await waitFor(() => expect(decide).toHaveBeenCalled());
    const formData: FormData = decide.mock.calls[0][1];
    expect(formData.get("outcome")).toBe("CONFIRMED");
    expect(formData.get("notificationDraft")).toBe("Prezados, segue a notificação. Att.");
  });

  it("falha da IA mostra o erro e permite gerar de novo", async () => {
    global.fetch = jest.fn().mockResolvedValue(streamResponse(['event: error\ndata: {"message":"A IA não respondeu."}\n\n']));
    render(<NotificationDraftPanel exceptionId="e1" canDecide decideAction={jest.fn()} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("A IA não respondeu.");

    global.fetch = completeDraft();
    await userEvent.click(screen.getByRole("button", { name: "Gerar novamente" }));
    expect(await screen.findByDisplayValue("Prezados, segue a notificação.")).toBeInTheDocument();
  });

  it("perfil de leitura vê a minuta, mas não as ações", async () => {
    global.fetch = completeDraft();
    render(<NotificationDraftPanel exceptionId="e1" canDecide={false} decideAction={jest.fn()} />);
    expect(await screen.findByDisplayValue("Prezados, segue a notificação.")).toHaveAttribute("readonly");
    expect(screen.queryByRole("button", { name: "Aprovar e Notificar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Rejeitar Alerta" })).not.toBeInTheDocument();
  });

  it("rejeitar abre o formulário de feedback", async () => {
    global.fetch = completeDraft();
    render(<NotificationDraftPanel exceptionId="e1" canDecide decideAction={jest.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Rejeitar Alerta" }));
    expect(screen.getByRole("dialog", { name: "Rejeitar alerta" })).toBeInTheDocument();
  });
});
