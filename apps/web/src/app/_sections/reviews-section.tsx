import { Skeleton } from "@/components/atoms/skeleton";
import { EventReviewList } from "@/components/organisms/event-review-list";
import { reviewEvent } from "@/actions/contract-events";
import { apiFetch } from "@/services/api";
import type { ListedEvent, Page } from "@/types/api";
import { getCurrentUser } from "@/services/session";

export async function ReviewsSection() {
  const [user, events] = await Promise.all([
    getCurrentUser(),
    apiFetch<Page<ListedEvent>>("/contract-events?status=PENDING_REVIEW&pageSize=100"),
  ]);
  return <EventReviewList events={events.data} canReview={user.role === "AUDITOR"} reviewAction={reviewEvent} />;
}

export function ReviewsFallback() {
  return (
    <div role="status" aria-label="Carregando os eventos" className="flex flex-col gap-3">
      <Skeleton className="h-48" />
      <Skeleton className="h-48" />
    </div>
  );
}
