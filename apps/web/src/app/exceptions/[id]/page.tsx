import { Suspense } from "react";
import { CockpitTemplate } from "@/components/templates/cockpit-template";
import { HeaderFallback, HeaderSection } from "../../_sections/header-section";
import { QueueFallback, QueueSection } from "../../_sections/queue-section";
import { WorkspaceFallback, WorkspaceSection } from "../../_sections/workspace-section";

export default function ExceptionPage({ params, searchParams }: PageProps<"/exceptions/[id]">) {
  return (
    <CockpitTemplate
      header={
        <Suspense fallback={<HeaderFallback />}>
          <HeaderSection section="exceptions" />
        </Suspense>
      }
      queue={
        <Suspense fallback={<QueueFallback />}>
          <QueueSection searchParams={searchParams} activeId={params.then((p) => p.id)} />
        </Suspense>
      }
    >
      <Suspense fallback={<WorkspaceFallback />}>
        <WorkspaceSection params={params} searchParams={searchParams} />
      </Suspense>
    </CockpitTemplate>
  );
}
