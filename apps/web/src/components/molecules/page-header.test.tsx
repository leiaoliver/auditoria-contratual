import { render, screen } from "@testing-library/react";
import Link from "next/link";
import { PageHeader } from "./page-header";

describe("PageHeader", () => {
  it("mostra rótulo, título, descrição e ações", () => {
    render(
      <PageHeader eyebrow="404" title="Não encontrado" description="O item não existe.">
        <Link href="/">Voltar</Link>
      </PageHeader>,
    );
    expect(screen.getByText("404")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Não encontrado" })).toBeInTheDocument();
    expect(screen.getByText("O item não existe.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar" })).toBeInTheDocument();
  });
});
