import { Badge } from "@/components/atoms/badge";
import { Skeleton } from "@/components/atoms/skeleton";
import { SEVERITY_VARIANT, STATUS_VARIANT } from "@/components/molecules/exception-card";
import { AskDrawer } from "@/components/organisms/ask-drawer";
import { CalculationPanel } from "@/components/organisms/calculation-panel";
import { ClausePanel } from "@/components/organisms/clause-panel";
import { ContractSummary } from "@/components/organisms/contract-summary";
import { DecisionRecord } from "@/components/organisms/decision-record";
import { LegalTimeline } from "@/components/organisms/legal-timeline";
import { NotificationDraftPanel } from "@/components/organisms/notification-draft-panel";
import { decideException } from "@/actions/exceptions";
import { apiFetch } from "@/services/api";
import type { ContractDetail, EventType, Timeline, Workspace } from "@/types/api";
import { EXCEPTION_STATUS_LABELS, SEVERITY_LABELS, ruleLabel } from "@/lib/labels";
import { getCurrentUser } from "@/services/session";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

interface WorkspaceSectionProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Workspace da exceção. Cálculo, cláusula e linha do tempo chegam prontos do
 * servidor; só a minuta é gerada depois, no navegador, sem segurar o resto.
 */
export async function WorkspaceSection({ params, searchParams }: WorkspaceSectionProps) {
  const [{ id }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const workspace = await apiFetch<Workspace>(`/exceptions/${encodeURIComponent(id)}`);

  const requested = typeof query.competencia === "string" && ISO_DATE.test(query.competencia) ? query.competencia : null;
  const competence = requested ?? workspace.competenceDate;
  const code = encodeURIComponent(workspace.contract.code);
  const [contract, timeline] = await Promise.all([
    apiFetch<ContractDetail>(`/contracts/${code}`),
    apiFetch<Timeline>(`/contracts/${code}/timeline${competence ? `?competencia=${competence}` : ""}`),
  ]);
  const eventTypes: Record<string, EventType> = Object.fromEntries(timeline.events.map((e) => [e.id, e.type]));
  const decided = workspace.status !== "OPEN";

  return (
    <>
      <ContractSummary contract={contract} actions={<AskDrawer contractCode={contract.code} events={eventTypes} />} />

      <LegalTimeline timeline={timeline} action={`/exceptions/${id}`} exceptionCompetence={workspace.competenceDate} />

      <section aria-labelledby="exception-title" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={SEVERITY_VARIANT[workspace.severity]}>{SEVERITY_LABELS[workspace.severity]}</Badge>
          <Badge variant={STATUS_VARIANT[workspace.status]} mono>{EXCEPTION_STATUS_LABELS[workspace.status]}</Badge>
        </div>
        <h2 id="exception-title" className="font-heading text-heading font-semibold text-foreground">
          {ruleLabel(workspace.ruleCode)}
        </h2>
        {workspace.summary && <p className="text-body text-muted-foreground">{workspace.summary}</p>}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <CalculationPanel {...workspace} />
        </div>
        <div className="xl:col-span-3">
          <ClausePanel clause={workspace.clause} />
        </div>
        <div className="xl:col-span-4">
          {decided ? (
            <DecisionRecord decisions={workspace.decisions} />
          ) : (
            <NotificationDraftPanel
              key={workspace.id}
              exceptionId={workspace.id}
              canDecide={user.role === "AUDITOR"}
              decideAction={decideException.bind(null, workspace.id)}
            />
          )}
        </div>
      </div>
    </>
  );
}

export function WorkspaceFallback() {
  return (
    <div role="status" aria-label="Carregando o workspace" className="flex flex-col gap-6">
      <Skeleton className="h-40" />
      <Skeleton className="h-64" />
      <div className="grid grid-cols-12 gap-6">
        <Skeleton className="col-span-5 h-96" />
        <Skeleton className="col-span-3 h-96" />
        <Skeleton className="col-span-4 h-96" />
      </div>
    </div>
  );
}
