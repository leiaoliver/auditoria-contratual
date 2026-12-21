import { act, renderHook, waitFor } from "@testing-library/react";
import { useSseStream } from "./use-sse-stream";

/** Resposta com corpo em streaming, entregando os trechos na ordem. */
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

afterEach(() => jest.restoreAllMocks());

describe("useSseStream", () => {
  it("acumula os trechos e termina em done", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue(
        streamResponse(['event: chunk\ndata: {"text":"Prezados, "}\n\n', 'event: chunk\ndata: {"text":"segue"}\n\nevent: done\ndata: {}\n\n']),
      );
    const { result } = renderHook(() => useSseStream({ url: "/api/x", autoStart: true }));

    await waitFor(() => expect(result.current.status).toBe("done"));
    expect(result.current.text).toBe("Prezados, segue");
  });

  it("evento error vira estado de erro com a mensagem da API", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue(streamResponse(['event: error\ndata: {"message":"A IA não respondeu.","code":"AI_UNAVAILABLE"}\n\n']));
    const { result } = renderHook(() => useSseStream({ url: "/api/x", autoStart: true }));

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.error).toBe("A IA não respondeu.");
  });

  it("erro HTTP antes do stream mostra o detail do Problem Details", async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, body: null, json: async () => ({ detail: "Contrato não encontrado." }) });
    const { result } = renderHook(() => useSseStream({ url: "/api/x", method: "POST" }));

    await act(() => result.current.start({ question: "Qual o saldo?" }));
    expect(result.current.status).toBe("error");
    expect(result.current.error).toBe("Contrato não encontrado.");
    expect(global.fetch).toHaveBeenCalledWith("/api/x", expect.objectContaining({ method: "POST", body: '{"question":"Qual o saldo?"}' }));
  });

  it("stream que acaba sem done é tratado como falha", async () => {
    global.fetch = jest.fn().mockResolvedValue(streamResponse(['event: chunk\ndata: {"text":"meio"}\n\n']));
    const { result } = renderHook(() => useSseStream({ url: "/api/x", autoStart: true }));

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.text).toBe("meio");
  });
});
