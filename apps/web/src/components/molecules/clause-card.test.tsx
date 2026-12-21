import { render, screen } from "@testing-library/react";
import { ClauseCard } from "./clause-card";

describe("ClauseCard", () => {
  it("cita o texto literal e o documento de origem", () => {
    render(<ClauseCard clause={{ text: "O preço é R$ 100,00.", source: { kind: "LEGAL_DOCUMENT", id: "d1", fileName: "contrato.pdf" } }} />);
    expect(screen.getByText("O preço é R$ 100,00.")).toBeInTheDocument();
    expect(screen.getByText("contrato.pdf")).toBeInTheDocument();
  });

  it("evento ainda não revisado mostra o status", () => {
    render(<ClauseCard clause={{ text: "Suspensão.", source: { kind: "CONTRACT_EVENT", id: "e", status: "PENDING_REVIEW" } }} />);
    expect(screen.getByText("Evento contratual")).toBeInTheDocument();
    expect(screen.getByText("Aguardando revisão")).toBeInTheDocument();
  });
});
