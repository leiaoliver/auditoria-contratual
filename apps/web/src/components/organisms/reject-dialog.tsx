"use client";

import { useActionState, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/atoms/alert";
import { Button } from "@/components/atoms/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/atoms/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/atoms/field";
import { NativeSelect, NativeSelectOption } from "@/components/atoms/native-select";
import { Textarea } from "@/components/atoms/textarea";
import { REJECTION_REASON_LABELS } from "@/lib/labels";
import type { RejectionReason } from "@/types/api";
import type { FormAction, FormState } from "@/types/form";

interface RejectState extends FormState {
  fieldErrors?: { rejectionReason?: string; comment?: string };
}

const MIN_COMMENT = 10;

interface RejectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  action: FormAction;
}

/**
 * Feedback estruturado ao rejeitar um alerta: motivo de uma lista fechada e
 * comentário livre. Valida aqui para responder na hora; a API valida de novo.
 */
export function RejectDialog({ open, onOpenChange, action }: RejectDialogProps) {
  const [reason, setReason] = useState<RejectionReason | "">("");
  const [comment, setComment] = useState("");

  const [state, dispatch, pending] = useActionState<RejectState, FormData>(async (previous, formData) => {
    const fieldErrors: RejectState["fieldErrors"] = {};
    if (!formData.get("rejectionReason")) fieldErrors.rejectionReason = "Escolha o motivo da rejeição.";
    if (String(formData.get("comment") ?? "").trim().length < MIN_COMMENT)
      fieldErrors.comment = `Explique o motivo em ao menos ${MIN_COMMENT} caracteres.`;
    if (fieldErrors.rejectionReason || fieldErrors.comment) return { fieldErrors };
    return action(previous, formData);
  }, {});

  const reasonError = state.fieldErrors?.rejectionReason;
  const commentError = state.fieldErrors?.comment;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-title">Rejeitar alerta</DialogTitle>
          <DialogDescription>
            O motivo alimenta a melhoria das regras. A exceção passa a <strong>Descartada</strong>.
          </DialogDescription>
        </DialogHeader>
        <form action={dispatch} noValidate className="flex flex-col gap-6">
          <input type="hidden" name="outcome" value="REJECTED" />
          <FieldGroup>
            <Field data-invalid={!!reasonError}>
              <FieldLabel htmlFor="rejectionReason">Motivo</FieldLabel>
              <NativeSelect
                id="rejectionReason"
                name="rejectionReason"
                value={reason}
                onChange={(e) => setReason(e.target.value as RejectionReason)}
                aria-invalid={!!reasonError}
                className="w-full"
              >
                <NativeSelectOption value="">Selecione o motivo</NativeSelectOption>
                {Object.entries(REJECTION_REASON_LABELS).map(([value, label]) => (
                  <NativeSelectOption key={value} value={value}>
                    {label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <FieldError>{reasonError}</FieldError>
            </Field>
            <Field data-invalid={!!commentError}>
              <FieldLabel htmlFor="comment">Comentário</FieldLabel>
              <Textarea id="comment" name="comment" value={comment} onChange={(e) => setComment(e.target.value)} aria-invalid={!!commentError} />
              {commentError ? <FieldError>{commentError}</FieldError> : <FieldDescription>Mínimo de {MIN_COMMENT} caracteres.</FieldDescription>}
            </Field>
          </FieldGroup>
          {state.message && !state.ok && (
            <Alert variant="destructive">
              <AlertTitle>{state.message}</AlertTitle>
              {state.errors?.length ? (
                <AlertDescription>
                  <ul className="list-disc pl-5">
                    {state.errors.map((error) => (
                      <li key={error}>{error}</li>
                    ))}
                  </ul>
                </AlertDescription>
              ) : null}
            </Alert>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" disabled={pending}>
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? "Registrando…" : "Confirmar rejeição"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
