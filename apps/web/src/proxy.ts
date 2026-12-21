import { NextResponse, type NextRequest } from "next/server";

/**
 * Checagem otimista: sem o cookie de sessão, nem tenta renderizar o cockpit.
 * A autorização de verdade acontece na API, a cada chamada.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has("auditoria_session")) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: ["/", "/exceptions/:path*", "/reviews/:path*"],
};
