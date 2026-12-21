import { render, screen } from "@testing-library/react";
import { DecisionRecord } from "./decision-record";

describe("DecisionRecord", () => {
  it("mostra o motivo estruturado e o comentário da rejeição", () => {
    render(
      <DecisionRecord
        decisions={[
          {
            id: "d1",
            outcome: "REJECTED",
            rejectionReason: "WITHIN_TOLERANCE",
            comment: "Diferença dentro da tolerância do contrato.",
            decidedBy: "Auditora Sul",
            createdAt: "2026-12-21T10:00:00Z",
          },
        ]}
      />,
    );
    expect(screen.getByText("Rejeitada")).toBeInTheDocument();
    expect(screen.getByText("Dentro da tolerância acordada")).toBeInTheDocument();
    expect(screen.getByText("Diferença dentro da tolerância do contrato.")).toBeInTheDocument();
    expect(screen.getByText(/por Auditora Sul/)).toBeInTheDocument();
  });
});
