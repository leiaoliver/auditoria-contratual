import Image from "next/image";
import { cn } from "@/lib/utils";

/** Ícones exportados da tela do Figma, em /public/icons (15×15). */
export type IconName = "exception-queue" | "ask-contract" | "approve";

interface IconProps {
  name: IconName;
  /** Inverte para branco sobre fundo escuro (botão primário). */
  inverted?: boolean;
  className?: string;
}

/** Decorativo: o texto ao lado já diz a ação, então não tem nome acessível. */
export function Icon({ name, inverted = false, className }: IconProps) {
  return (
    <Image
      src={`/icons/${name}.svg`}
      alt=""
      width={15}
      height={15}
      data-icon="inline-start"
      className={cn(inverted && "invert", className)}
    />
  );
}
