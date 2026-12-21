import Link from "next/link";
import { Button } from "@/components/atoms/button";
import { Icon } from "@/components/atoms/icon";
import { UserBadge } from "@/components/molecules/user-badge";
import { cn } from "@/lib/utils";
import type { Role } from "@/types/api";

interface AppHeaderProps {
  user: { name: string; role: Role; regional: string };
  section: "exceptions" | "reviews";
  logoutAction: () => Promise<void>;
}

const NAV = [
  { key: "exceptions", href: "/exceptions", label: "Fila de exceções", icon: "exception-queue" },
  { key: "reviews", href: "/reviews", label: "Revisão de eventos", icon: null },
] as const;

export function AppHeader({ user, section, logoutAction }: AppHeaderProps) {
  return (
    <header className="flex items-center justify-between gap-6 border-b border-border bg-background px-6 py-2">
      <div className="flex items-center gap-8">
        <Link href="/exceptions" className="font-heading text-heading font-semibold text-primary">
          AuditaCore
        </Link>
        <nav aria-label="Principal" className="flex gap-1">
          {NAV.map((item) => (
            <Button
              key={item.key}
              asChild
              variant="ghost"
              className={cn(section === item.key ? "bg-accent text-accent-foreground" : "text-muted-foreground")}
            >
              <Link href={item.href} aria-current={section === item.key ? "page" : undefined}>
                {item.icon && <Icon name={item.icon} />}
                {item.label}
              </Link>
            </Button>
          ))}
        </nav>
      </div>
      <div className="flex items-center gap-4">
        <UserBadge {...user} />
        <form action={logoutAction}>
          <Button type="submit" variant="ghost">
            Sair
          </Button>
        </form>
      </div>
    </header>
  );
}
