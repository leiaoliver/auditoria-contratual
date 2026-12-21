"use server";

import { redirect } from "next/navigation";
import { createSession } from "@/services/api";
import { clearToken, saveToken } from "@/services/session";
import type { ProblemDetails, Session } from "@/types/api";
import type { FormState } from "@/types/form";

export async function login(_state: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { message: "Informe e-mail e senha." };

  const response = await createSession(email, password);
  if (!response.ok) {
    const problem = (await response.json().catch(() => null)) as ProblemDetails | null;
    return { message: problem?.detail ?? "Não foi possível entrar.", errors: problem?.errors };
  }
  const session = (await response.json()) as Session;
  await saveToken(session.accessToken, session.expiresIn);
  redirect("/exceptions");
}

export async function logout(): Promise<void> {
  await clearToken();
  redirect("/login");
}
