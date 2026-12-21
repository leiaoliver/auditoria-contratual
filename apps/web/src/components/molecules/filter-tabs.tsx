import Link from "next/link";
import { cn } from "@/lib/utils";

export interface FilterTab {
  label: string;
  href: string;
  active: boolean;
}

/** Abas de filtro como links: o filtro fica na URL e sobrevive ao recarregar. */
export function FilterTabs({ tabs, label }: { tabs: FilterTab[]; label: string }) {
  return (
    <nav aria-label={label} className="flex overflow-x-auto border-b border-border">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "-mb-px flex-1 whitespace-nowrap border-b-2 px-1.5 py-2 text-center text-caption font-semibold",
            tab.active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
