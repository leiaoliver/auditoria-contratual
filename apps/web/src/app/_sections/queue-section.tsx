import { Skeleton } from "@/components/atoms/skeleton";
import { ExceptionQueue, type QueueFilters, type QueueStatus } from "@/components/organisms/exception-queue";
import { apiFetch } from "@/services/api";
import type { ExceptionSummary, Page } from "@/types/api";
import { RULE_LABELS } from "@/lib/labels";

type SearchParams = Record<string, string | string[] | undefined>;

const STATUSES: QueueStatus[] = ["OPEN", "CONFIRMED", "DISMISSED", "ALL"];
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Lê os filtros da URL, descartando valores que a API recusaria. */
export function parseQueueFilters(searchParams: SearchParams): QueueFilters {
  const status = first(searchParams.status);
  const rule = first(searchParams.rule);
  const page = Number(first(searchParams.page));
  return {
    status: STATUSES.includes(status as QueueStatus) ? (status as QueueStatus) : "OPEN",
    rule: rule && rule in RULE_LABELS ? rule : undefined,
    page: Number.isInteger(page) && page > 1 ? page : undefined,
  };
}

interface QueueSectionProps {
  searchParams: Promise<SearchParams>;
  activeId?: Promise<string>;
}

export async function QueueSection({ searchParams, activeId }: QueueSectionProps) {
  const [query, active] = await Promise.all([searchParams, activeId]);
  const filters = parseQueueFilters(query);
  const params = new URLSearchParams();
  if (filters.status !== "ALL") params.set("status", filters.status);
  if (filters.rule) params.set("rule", filters.rule);
  if (filters.page) params.set("page", String(filters.page));
  // Sem `sort`, a API já ordena pela severidade, a mais grave primeiro.
  const page = await apiFetch<Page<ExceptionSummary>>(`/exceptions?${params}`);
  return <ExceptionQueue page={page} filters={filters} activeId={active} />;
}

export function QueueFallback() {
  return (
    <div role="status" aria-label="Carregando a fila" className="flex flex-col gap-2">
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-28" />
      ))}
    </div>
  );
}
