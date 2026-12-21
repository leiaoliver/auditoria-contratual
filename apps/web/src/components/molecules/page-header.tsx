import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  /** Rótulo curto acima do título (ex.: o código de erro). */
  eyebrow?: string;
  align?: "start" | "center";
  children?: ReactNode;
}

/** Título de página com descrição, no mesmo padrão em todas as telas. */
export function PageHeader({ title, description, eyebrow, align = "start", children }: PageHeaderProps) {
  return (
    <div className={cn("flex max-w-3xl flex-col gap-2", align === "center" && "items-center text-center")}>
      {eyebrow && <p className="font-mono text-caption uppercase tracking-wide text-muted-foreground">{eyebrow}</p>}
      <h1 className="font-heading text-heading font-semibold">{title}</h1>
      {description && <p className="max-w-md text-body text-muted-foreground">{description}</p>}
      {children}
    </div>
  );
}
