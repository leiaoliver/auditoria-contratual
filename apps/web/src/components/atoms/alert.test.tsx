import { render, screen } from "@testing-library/react";
import { Alert, AlertDescription, AlertTitle } from "./alert";

describe("Alert", () => {
  it("anuncia título e descrição", () => {
    render(
      <Alert variant="destructive">
        <AlertTitle>A exceção já foi decidida.</AlertTitle>
        <AlertDescription>Recarregue a página.</AlertDescription>
      </Alert>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("A exceção já foi decidida.Recarregue a página.");
  });

  it("aceita outro papel para avisos estáticos", () => {
    render(<Alert role="note">Fora do cálculo</Alert>);
    expect(screen.getByRole("note")).toHaveTextContent("Fora do cálculo");
  });
});
