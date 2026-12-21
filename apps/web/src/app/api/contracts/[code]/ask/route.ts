import type { NextRequest } from "next/server";
import { proxySse } from "@/services/api";

/** Repassa a pergunta e a resposta em streaming do assistente do contrato. */
export async function POST(request: NextRequest, context: RouteContext<"/api/contracts/[code]/ask">) {
  const { code } = await context.params;
  return proxySse(`/contracts/${encodeURIComponent(code)}/ask`, {
    method: "POST",
    body: await request.text(),
    signal: request.signal,
  });
}
