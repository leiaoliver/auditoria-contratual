import { render, screen } from "@testing-library/react";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./card";

describe("Card", () => {
  it("monta cabeçalho, conteúdo e rodapé", () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Memória de cálculo</CardTitle>
          <CardDescription>determinística</CardDescription>
          <CardAction>
            <button>Ação</button>
          </CardAction>
        </CardHeader>
        <CardContent>passos</CardContent>
        <CardFooter>rodapé</CardFooter>
      </Card>,
    );
    expect(screen.getByText("Memória de cálculo")).toBeInTheDocument();
    expect(screen.getByText("determinística")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ação" })).toBeInTheDocument();
    expect(screen.getByText("passos")).toBeInTheDocument();
    expect(screen.getByText("rodapé")).toBeInTheDocument();
  });
});
