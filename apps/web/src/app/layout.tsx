import type { Metadata } from "next";
import { Commissioner, Crimson_Pro, Spline_Sans_Mono } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";

const crimsonPro = Crimson_Pro({ variable: "--font-crimson-pro", subsets: ["latin"], weight: ["600"] });
const commissioner = Commissioner({ variable: "--font-commissioner", subsets: ["latin"], weight: ["400", "600"] });
const splineSansMono = Spline_Sans_Mono({ variable: "--font-spline-sans-mono", subsets: ["latin"], weight: ["500", "600"] });

export const metadata: Metadata = {
  title: "AuditaCore · Cockpit de Auditoria",
  description: "Auditoria de medições e faturas contra contratos que mudam no tempo.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={cn("h-full antialiased", crimsonPro.variable, commissioner.variable, splineSansMono.variable)}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
