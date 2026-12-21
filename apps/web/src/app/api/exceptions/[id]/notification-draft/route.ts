import type { NextRequest } from "next/server";
import { proxySse } from "@/services/api";

/** Repassa ao navegador a minuta em streaming, autenticando com o cookie httpOnly. */
export async function GET(request: NextRequest, context: RouteContext<"/api/exceptions/[id]/notification-draft">) {
  const { id } = await context.params;
  return proxySse(`/exceptions/${encodeURIComponent(id)}/notification-draft`, { method: "GET", signal: request.signal });
}
