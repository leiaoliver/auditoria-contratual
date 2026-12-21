import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@/types/api";

/**
 * Sessão do cockpit: o JWT emitido pela API fica num cookie httpOnly, que o
 * JavaScript do navegador não lê. Só o servidor do Next o repassa à API.
 */
export const SESSION_COOKIE = "auditoria_session";

export interface CurrentUser {
  id: string;
  name: string;
  role: Role;
  regional: string;
}

interface TokenPayload {
  sub: string;
  name: string;
  role: Role;
  regional: string;
}

export async function readToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

export async function saveToken(token: string, maxAgeSeconds: number): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export async function clearToken(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

/**
 * Lê papel e regional do token só para exibir (nome, regional, botões).
 * Quem valida a assinatura, a expiração e as permissões é a API, a cada
 * chamada; o cookie expira junto com o token (maxAge = expiresIn). Ler o
 * relógio aqui também quebraria a pré-renderização parcial do Next.
 */
export function decodeUser(token: string): CurrentUser | null {
  const [, payload] = token.split(".");
  if (!payload) return null;
  try {
    const json = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as TokenPayload;
    if (!json.sub || !json.role || !json.regional) return null;
    return { id: json.sub, name: json.name, role: json.role, regional: json.regional };
  } catch {
    return null;
  }
}

/** Usuário logado; sem sessão válida, vai para o login. Chamar dentro de Suspense. */
export async function getCurrentUser(): Promise<CurrentUser> {
  const token = await readToken();
  const user = token ? decodeUser(token) : null;
  if (!user) redirect("/login");
  return user;
}
