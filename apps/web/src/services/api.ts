import "server-only";
import { notFound, redirect } from "next/navigation";
import type { ProblemDetails } from "@/types/api";
import type { FormState } from "@/types/form";
import { readToken } from "./session";

const API_URL = process.env.API_URL ?? "http://localhost:3001";

/** Erro da API com o corpo Problem Details, para mostrar `detail` e `errors` ao usuário. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly problem: ProblemDetails,
  ) {
    super(problem.detail ?? problem.title);
  }
}

async function readProblem(response: Response): Promise<ProblemDetails> {
  try {
    return (await response.json()) as ProblemDetails;
  } catch {
    return { title: response.statusText || "Erro", status: response.status };
  }
}

async function authorizedFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await readToken();
  if (!token) redirect("/login");
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (!headers.has("Accept")) headers.set("Accept", "application/json");
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return fetch(`${API_URL}${path}`, { ...init, headers, cache: "no-store" });
}

/**
 * Chamada autenticada à API. 401 volta ao login; 404 vira a página de "não
 * encontrado" (é assim que a API responde a um recurso de outra regional).
 */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await authorizedFetch(path, init);
  if (response.status === 401) redirect("/login");
  if (response.status === 404) notFound();
  if (!response.ok) throw new ApiError(response.status, await readProblem(response));
  return (await response.json()) as T;
}

/** Login: a única chamada sem token. */
export async function createSession(email: string, password: string): Promise<Response> {
  return fetch(`${API_URL}/sessions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
  });
}

const SSE_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  "X-Accel-Buffering": "no",
};

/**
 * Repassa um stream SSE da API ao navegador (usado pelos route handlers).
 * Erros antes do primeiro byte voltam com o status e o Problem Details da
 * API; o abort do navegador cancela a chamada à API e, com ela, a IA.
 */
export async function proxySse(path: string, init: RequestInit & { signal: AbortSignal }): Promise<Response> {
  const token = await readToken();
  if (!token) return Response.json({ title: "Não autenticado", status: 401 }, { status: 401 });

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  headers.set("Accept", "text/event-stream");
  if (init.body) headers.set("Content-Type", "application/json");

  const upstream = await fetch(`${API_URL}${path}`, { ...init, headers, cache: "no-store" });
  if (!upstream.ok || !upstream.body) {
    return Response.json(await readProblem(upstream), { status: upstream.status });
  }
  return new Response(upstream.body, { status: 200, headers: SSE_HEADERS });
}

/** Converte um erro da API no estado de formulário; erro inesperado continua subindo. */
export function toFormFailure(error: unknown): FormState {
  if (error instanceof ApiError) return { message: error.message, errors: error.problem.errors };
  throw error;
}
