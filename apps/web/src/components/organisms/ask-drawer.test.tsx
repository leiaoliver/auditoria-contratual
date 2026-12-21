import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AskDrawer } from "./ask-drawer";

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

describe("AskDrawer", () => {
  it("abre, envia a pergunta e mostra a resposta com a citação", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue(
        streamResponse(['event: chunk\ndata: {"text":"Sim, suspenso em maio [evento:ev3]."}\n\nevent: done\ndata: {}\n\n']),
      );
    render(<AskDrawer contractCode="CT-003" events={{ ev3: "SUSPENSAO" }} />);

    await userEvent.click(screen.getByRole("button", { name: "Perguntar ao contrato" }));
    await userEvent.type(screen.getByLabelText("Pergunta"), "Estava suspenso em maio?");
    await userEvent.click(screen.getByRole("button", { name: "Perguntar" }));

    expect(await screen.findByText("Suspensão")).toHaveAttribute("title", "Evento ev3");
    expect(screen.getByRole("status")).toHaveTextContent("Resposta gerada por IA");
    expect(global.fetch).toHaveBeenCalledWith(
      "/api/contracts/CT-003/ask",
      expect.objectContaining({ method: "POST", body: '{"question":"Estava suspenso em maio?"}' }),
    );
  });

  it("não envia pergunta curta demais", async () => {
    global.fetch = jest.fn();
    render(<AskDrawer contractCode="CT-003" events={{}} />);
    await userEvent.click(screen.getByRole("button", { name: "Perguntar ao contrato" }));
    await userEvent.type(screen.getByLabelText("Pergunta"), "oi");
    expect(screen.getByRole("button", { name: "Perguntar" })).toBeDisabled();
  });

  it("fechar esconde o painel", async () => {
    render(<AskDrawer contractCode="CT-003" events={{}} />);
    await userEvent.click(screen.getByRole("button", { name: "Perguntar ao contrato" }));
    await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
