/** Estado devolvido aos formulários: mensagem geral e erros de validação da API. */
export interface FormState {
  ok?: boolean;
  message?: string;
  errors?: string[];
}

/** Assinatura de uma Server Action usada com useActionState. */
export type FormAction = (state: FormState, formData: FormData) => Promise<FormState>;
