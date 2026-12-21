"use client";

import { useActionState, useState } from "react";
import { Alert, AlertTitle } from "@/components/atoms/alert";
import { Button } from "@/components/atoms/button";
import { Field, FieldGroup, FieldLabel } from "@/components/atoms/field";
import { Input } from "@/components/atoms/input";
import type { FormAction } from "@/types/form";

export function LoginForm({ action }: { action: FormAction }) {
  const [email, setEmail] = useState("");
  const [state, dispatch, pending] = useActionState(action, {});

  return (
    <form action={dispatch} className="flex flex-col gap-6">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="email">E-mail</FieldLabel>
          <Input id="email" name="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="password">Senha</FieldLabel>
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
        </Field>
      </FieldGroup>
      {state.message && (
        <Alert variant="destructive">
          <AlertTitle>{state.message}</AlertTitle>
        </Alert>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
