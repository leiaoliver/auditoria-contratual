import { Suspense } from "react";
import { PageHeader } from "@/components/molecules/page-header";
import { CockpitTemplate } from "@/components/templates/cockpit-template";
import { HeaderFallback, HeaderSection } from "../_sections/header-section";
import { QueueFallback, QueueSection } from "../_sections/queue-section";

export default function ExceptionsPage({ searchParams }: PageProps<"/exceptions">) {
  return (
    <CockpitTemplate
      header={
        <Suspense fallback={<HeaderFallback />}>
          <HeaderSection section="exceptions" />
        </Suspense>
      }
      queue={
        <Suspense fallback={<QueueFallback />}>
          <QueueSection searchParams={searchParams} />
        </Suspense>
      }
    >
      <div className="flex flex-1 items-center justify-center">
        <PageHeader
          title="Selecione uma exceção"
          description="Escolha um item da fila para ver a memória de cálculo, a cláusula do contrato e a minuta de notificação."
          align="center"
        />
      </div>
    </CockpitTemplate>
  );
}
