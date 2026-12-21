import { render, screen, within } from "@testing-library/react";
import { timelineFixture } from "@/test/fixtures";
import { LegalTimeline } from "./legal-timeline";

describe("LegalTimeline", () => {
  it("destaca a versão vigente na competência e explica a resolução", () => {
    render(<LegalTimeline timeline={timelineFixture} action="/exceptions/e1" />);
    const versions = within(screen.getByRole("list", { name: "Versões do contrato" })).getAllByRole("listitem");
    expect(versions).toHaveLength(2);
    expect(versions[0]).toHaveAttribute("aria-current", "true");
    expect(versions[1]).toHaveTextContent("Aditivo de preço (LPU)");
    expect(screen.getByLabelText("Resolução temporal")).toHaveTextContent("Em 15/03/2025, o contrato está vigente");
  });

  it("o seletor de competência envia para a própria página", () => {
    render(<LegalTimeline timeline={timelineFixture} action="/exceptions/e1" />);
    const input = screen.getByLabelText("Competência");
    expect(input).toHaveValue("2025-03-15");
    expect(input.closest("form")).toHaveAttribute("action", "/exceptions/e1");
  });

  it("evento pendente aparece à parte, fora do cálculo", () => {
    render(<LegalTimeline timeline={timelineFixture} action="/x" />);
    expect(screen.getByText("Fora do cálculo até a revisão humana")).toBeInTheDocument();
    expect(screen.getByText("Novo preço a partir de setembro.")).toBeInTheDocument();
  });

  it("oferece voltar à competência da exceção quando outra data foi escolhida", () => {
    render(<LegalTimeline timeline={timelineFixture} action="/exceptions/e1" exceptionCompetence="2025-07-01" />);
    expect(screen.getByRole("link", { name: "Voltar à competência da exceção" })).toHaveAttribute("href", "/exceptions/e1");
  });
});
