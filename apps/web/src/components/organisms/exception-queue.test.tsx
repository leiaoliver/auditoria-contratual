import { render, screen } from "@testing-library/react";
import type { ExceptionSummary, Page } from "@/types/api";
import { exceptionFixture } from "@/test/fixtures";
import { ExceptionQueue, queueQuery } from "./exception-queue";

const page = (data: ExceptionSummary[], extra: Partial<Page<ExceptionSummary>> = {}): Page<ExceptionSummary> => ({
  data,
  page: 1,
  pageSize: 20,
  total: data.length,
  totalPages: 1,
  _links: {},
  ...extra,
});

describe("ExceptionQueue", () => {
  it("lista as exceções mantendo os filtros no link", () => {
    render(<ExceptionQueue page={page([exceptionFixture])} filters={{ status: "ALL" }} activeId="e1" />);
    expect(screen.getByRole("link", { name: /Divergência de cobrança/ })).toHaveAttribute("href", "/exceptions/e1?status=ALL");
    expect(screen.getByRole("link", { name: "Todas" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Abertas" })).toHaveAttribute("href", "/exceptions");
    expect(screen.getByText("1 no total")).toBeInTheDocument();
  });

  it("fila vazia avisa que não há exceções", () => {
    render(<ExceptionQueue page={page([])} filters={{ status: "OPEN" }} />);
    expect(screen.getByText("Nenhuma exceção com esses filtros.")).toBeInTheDocument();
  });

  it("pagina mantendo os filtros", () => {
    render(<ExceptionQueue page={page([exceptionFixture], { page: 2, totalPages: 3, total: 41 })} filters={{ status: "OPEN", rule: "CEILING_EXCEEDED" }} />);
    expect(screen.getByRole("link", { name: "Anterior" })).toHaveAttribute("href", "/exceptions?rule=CEILING_EXCEEDED");
    expect(screen.getByRole("link", { name: "Próxima" })).toHaveAttribute("href", "/exceptions?rule=CEILING_EXCEEDED&page=3");
  });

  it("monta a query só com os filtros preenchidos", () => {
    expect(queueQuery({ status: "OPEN", page: 1 })).toBe("");
    expect(queueQuery({ status: "DISMISSED", page: 2 })).toBe("?status=DISMISSED&page=2");
  });
});
