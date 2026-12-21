/** @jest-environment node */
import { decodeUser } from "./session";

jest.mock("server-only", () => ({}));
jest.mock("next/headers", () => ({ cookies: jest.fn() }));
jest.mock("next/navigation", () => ({ redirect: jest.fn() }));

const token = (payload: object) => `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.s`;

describe("decodeUser", () => {
  it("lê nome, papel e regional do token", () => {
    expect(decodeUser(token({ sub: "u1", name: "Auditora Sul", role: "AUDITOR", regional: "SUL" }))).toEqual({
      id: "u1",
      name: "Auditora Sul",
      role: "AUDITOR",
      regional: "SUL",
    });
  });

  it("token sem papel ou regional conta como sem sessão", () => {
    expect(decodeUser(token({ sub: "u1", name: "x" }))).toBeNull();
  });

  it("token malformado conta como sem sessão", () => {
    expect(decodeUser("lixo")).toBeNull();
  });
});
