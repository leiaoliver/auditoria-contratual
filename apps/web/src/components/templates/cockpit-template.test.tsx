import { render, screen } from "@testing-library/react";
import { CockpitTemplate } from "./cockpit-template";

describe("CockpitTemplate", () => {
  it("posiciona cabeçalho, fila e conteúdo", () => {
    render(
      <CockpitTemplate header={<header>cabeçalho</header>} queue={<p>fila</p>}>
        <p>conteúdo</p>
      </CockpitTemplate>,
    );
    expect(screen.getByRole("banner")).toHaveTextContent("cabeçalho");
    expect(screen.getByRole("complementary", { name: "Fila" })).toHaveTextContent("fila");
    expect(screen.getByRole("main")).toHaveTextContent("conteúdo");
  });

  it("sem fila, o conteúdo ocupa a largura toda", () => {
    render(<CockpitTemplate header={<header />}>conteúdo</CockpitTemplate>);
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  });
});
