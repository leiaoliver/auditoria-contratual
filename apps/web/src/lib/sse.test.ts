import { createSseParser } from "./sse";

describe("createSseParser", () => {
  it("lê eventos completos com JSON", () => {
    const parser = createSseParser();
    const events = parser.push('event: chunk\ndata: {"text":"Olá"}\n\nevent: done\ndata: {}\n\n');
    expect(events).toEqual([
      { event: "chunk", data: { text: "Olá" } },
      { event: "done", data: {} },
    ]);
  });

  it("junta um evento que chegou partido em dois trechos", () => {
    const parser = createSseParser();
    expect(parser.push('event: chunk\ndata: {"te')).toEqual([]);
    expect(parser.push('xt":"Olá"}\n\n')).toEqual([{ event: "chunk", data: { text: "Olá" } }]);
  });

  it("entrega no flush o último evento sem a linha em branco final", () => {
    const parser = createSseParser();
    parser.push('event: error\ndata: {"code":"AI_UNAVAILABLE"}');
    expect(parser.flush()).toEqual([{ event: "error", data: { code: "AI_UNAVAILABLE" } }]);
  });
});
