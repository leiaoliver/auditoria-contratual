import { Badge } from "@/components/atoms/badge";
import type { Role } from "@/types/api";
import { ROLE_LABELS } from "@/lib/labels";

/**
 * Quem está logado. A regional é só exibida: vem do token e não pode ser
 * trocada pela interface.
 */
export function UserBadge({ name, role, regional }: { name: string; role: Role; regional: string }) {
  return (
    <div className="flex items-center gap-3">
      <Badge variant="accent" mono>
        Regional {regional}
      </Badge>
      <span className="flex flex-col text-right leading-tight">
        <span className="text-body font-semibold text-foreground">{name}</span>
        <span className="text-caption text-muted-foreground">{ROLE_LABELS[role]}</span>
      </span>
    </div>
  );
}
