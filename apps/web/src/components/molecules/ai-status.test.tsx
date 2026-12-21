import { render, screen } from "@testing-library/react";
import { AiStatus } from "./ai-status";

describe("AiStatus", () => {
  it.each([
    ["connecting", "Consultando a IA…"],
    ["streaming", "Gerando a minuta…"],
    ["done", "Rascunho gerado por IA"],
    ["error", "A IA não respondeu"],
  ] as const)("%s mostra '%s'", (status, text) => {
    render(<AiStatus status={status} />);
    expect(screen.getByRole("status")).toHaveTextContent(text);
  });

  it("aceita textos próprios por estado", () => {
    render(<AiStatus status="streaming" labels={{ streaming: "Respondendo…" }} />);
    expect(screen.getByRole("status")).toHaveTextContent("Respondendo…");
  });
});
