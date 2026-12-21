import Link from "next/link";
import { Button } from "@/components/atoms/button";
import { NativeSelect, NativeSelectOption } from "@/components/atoms/native-select";
import { ExceptionCard } from "@/components/molecules/exception-card";
import { EmptyState } from "@/components/molecules/empty-state";
import { FilterTabs } from "@/components/molecules/filter-tabs";
import type { ExceptionStatus, ExceptionSummary, Page } from "@/types/api";
import { RULE_LABELS } from "@/lib/labels";

/** Status da fila; sem filtro na URL, mostra as abertas, que aguardam decisão. */
export type QueueStatus = ExceptionStatus | "ALL";

export interface QueueFilters {
  status: QueueStatus;
  rule?: string;
  page?: number;
}

/** Query string da fila, para os filtros acompanharem a navegação. */
export function queueQuery({ status, rule, page }: QueueFilters): string {
  const params = new URLSearchParams();
  if (status !== "OPEN") params.set("status", status);
  if (rule) params.set("rule", rule);
  if (page && page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `?${query}` : "";
}

const STATUS_TABS: Array<{ label: string; status: QueueStatus }> = [
  { label: "Abertas", status: "OPEN" },
  { label: "Confirmadas", status: "CONFIRMED" },
  { label: "Descartadas", status: "DISMISSED" },
  { label: "Todas", status: "ALL" },
];

interface ExceptionQueueProps {
  page: Page<ExceptionSummary>;
  filters: QueueFilters;
  activeId?: string;
}

export function ExceptionQueue({ page, filters, activeId }: ExceptionQueueProps) {
  const query = queueQuery(filters);
  return (
    <section aria-labelledby="queue-title" className="flex h-full flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <h2 id="queue-title" className="font-heading text-title font-semibold text-foreground">
          Fila de exceções
        </h2>
        <span className="font-mono text-caption text-muted-foreground">{page.total} no total</span>
      </div>

      <FilterTabs
        label="Status das exceções"
        tabs={STATUS_TABS.map((tab) => ({
          label: tab.label,
          href: `/exceptions${queueQuery({ status: tab.status, rule: filters.rule })}`,
          active: tab.status === filters.status,
        }))}
      />

      <form action="/exceptions" className="flex gap-2">
        {filters.status !== "OPEN" && <input type="hidden" name="status" value={filters.status} />}
        <NativeSelect name="rule" aria-label="Regra" defaultValue={filters.rule ?? ""} className="flex-1">
          <NativeSelectOption value="">Todas as regras</NativeSelectOption>
          {Object.entries(RULE_LABELS).map(([code, label]) => (
            <NativeSelectOption key={code} value={code}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button type="submit" variant="outline">
          Filtrar
        </Button>
      </form>

      {page.data.length === 0 ? (
        <EmptyState>Nenhuma exceção com esses filtros.</EmptyState>
      ) : (
        <ul className="flex flex-col gap-2">
          {page.data.map((exception) => (
            <li key={exception.id}>
              <ExceptionCard exception={exception} href={`/exceptions/${exception.id}${query}`} active={exception.id === activeId} />
            </li>
          ))}
        </ul>
      )}

      {page.totalPages > 1 && (
        <nav aria-label="Páginas" className="mt-auto flex items-center justify-between text-caption text-muted-foreground">
          {page.page > 1 ? (
            <Link href={`/exceptions${queueQuery({ ...filters, page: page.page - 1 })}`} className="font-semibold text-primary underline-offset-4 hover:underline">
              Anterior
            </Link>
          ) : (
            <span />
          )}
          <span>
            Página {page.page} de {page.totalPages}
          </span>
          {page.page < page.totalPages ? (
            <Link href={`/exceptions${queueQuery({ ...filters, page: page.page + 1 })}`} className="font-semibold text-primary underline-offset-4 hover:underline">
              Próxima
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </section>
  );
}
