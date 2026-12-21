"use client";

import { Button } from "@/components/atoms/button";
import { PageHeader } from "@/components/molecules/page-header";

export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <PageHeader
        title="Não foi possível carregar"
        description={error.message || "A API não respondeu como esperado."}
        align="center"
      >
        <Button onClick={() => retry()}>Tentar de novo</Button>
      </PageHeader>
    </main>
  );
}
