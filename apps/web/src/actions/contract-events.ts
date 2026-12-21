"use server";

import { refresh } from "next/cache";
import { apiFetch, toFormFailure } from "@/services/api";
import type { ReviewedEvent } from "@/types/api";
import type { FormState } from "@/types/form";

/**
 * Revisão de um evento proposto pela IA; aprovado, o contrato é reauditado na
 * hora. O id vem do formulário para a lista inteira compartilhar um estado: o
 * resultado da reauditoria continua visível quando o evento sai da lista.
 */
export async function reviewEvent(_state: FormState, formData: FormData): Promise<FormState> {
  const eventId = String(formData.get("eventId") ?? "");
  const status = formData.get("status") === "APPROVED" ? "APPROVED" : "REJECTED";
  const reviewNote = String(formData.get("reviewNote") ?? "").trim() || undefined;
  let reviewed: ReviewedEvent;
  try {
    reviewed = await apiFetch<ReviewedEvent>(`/contract-events/${encodeURIComponent(eventId)}`, {
      method: "PATCH",
      body: JSON.stringify({ status, reviewNote }),
    });
  } catch (error) {
    return toFormFailure(error);
  }
  refresh();
  const { created, removed, open } = reviewed.audit;
  return {
    ok: true,
    message:
      status === "APPROVED"
        ? `Evento aprovado. Reauditoria: ${created} exceção(ões) nova(s), ${removed} removida(s), ${open} aberta(s).`
        : "Evento rejeitado. Ele não afeta o cálculo.",
  };
}
