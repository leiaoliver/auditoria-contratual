"use server";

import { refresh } from "next/cache";
import { apiFetch, toFormFailure } from "@/services/api";
import type { FormState } from "@/types/form";

/** Decisão humana sobre a exceção. A API recusa VIEWER (403) e uma segunda decisão (409). */
export async function decideException(exceptionId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const outcome = formData.get("outcome");
  const body =
    outcome === "REJECTED"
      ? {
          outcome,
          rejectionReason: formData.get("rejectionReason") || undefined,
          comment: String(formData.get("comment") ?? ""),
        }
      : {
          outcome: "CONFIRMED",
          comment: String(formData.get("comment") ?? "") || undefined,
          notificationDraft: String(formData.get("notificationDraft") ?? "") || undefined,
        };
  try {
    await apiFetch(`/exceptions/${encodeURIComponent(exceptionId)}/decisions`, {
      method: "POST",
      body: JSON.stringify(body),
    });
  } catch (error) {
    return toFormFailure(error);
  }
  refresh();
  return { ok: true, message: outcome === "REJECTED" ? "Alerta rejeitado." : "Exceção confirmada." };
}
