import { render, screen } from "@testing-library/react";
import { CitationText } from "./citation-text";

describe("CitationText", () => {
  it("troca a citação pelo tipo do evento citado", () => {
    render(<CitationText text="O contrato foi suspenso [evento:ev1] em maio." events={{ ev1: "SUSPENSAO" }} />);
    expect(screen.getByText("Suspensão")).toHaveAttribute("title", "Evento ev1");
    expect(screen.getByText(/O contrato foi suspenso/)).toHaveTextContent("O contrato foi suspenso Suspensão em maio.");
  });

  it("texto sem citação fica como veio", () => {
    render(<CitationText text="Sem eventos." events={{}} />);
    expect(screen.getByText("Sem eventos.")).toBeInTheDocument();
  });
});
