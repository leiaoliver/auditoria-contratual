import Link from "next/link";
import { Button } from "@/components/atoms/button";
import { PageHeader } from "@/components/molecules/page-header";

/** Também é a resposta para um recurso de outra regional: a API devolve 404, sem confirmar que existe. */
export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <PageHeader
        eyebrow="404"
        title="Não encontrado nesta regional"
        description="O item não existe ou pertence a outra regional, que o seu acesso não alcança."
        align="center"
      >
        <Button asChild variant="link">
          <Link href="/exceptions">Voltar à fila de exceções</Link>
        </Button>
      </PageHeader>
    </main>
  );
}
