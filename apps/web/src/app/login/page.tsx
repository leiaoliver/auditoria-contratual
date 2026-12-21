import type { Metadata } from "next";
import { LoginForm } from "@/components/organisms/login-form";
import { AuthTemplate } from "@/components/templates/auth-template";
import { login } from "@/actions/auth";

export const metadata: Metadata = { title: "Entrar · AuditaCore" };

export default function LoginPage() {
  return (
    <AuthTemplate title="Entrar no cockpit" subtitle="Use a conta da sua regional. O acesso é limitado aos contratos dela.">
      <LoginForm action={login} />
    </AuthTemplate>
  );
}
