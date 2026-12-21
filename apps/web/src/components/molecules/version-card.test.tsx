import { render, screen, within } from "@testing-library/react";
import { timelineFixture } from "@/test/fixtures";
import { VersionCard } from "./version-card";

describe("VersionCard", () => {
  it("versão vigente aparece destacada com o selo", () => {
    render(
      <ul>
        <VersionCard version={timelineFixture.versions[0]} eventTypes={[]} />
      </ul>,
    );
    const card = screen.getByRole("listitem");
    expect(card).toHaveAttribute("aria-current", "true");
    expect(within(card).getByText("Vigente na competência")).toBeInTheDocument();
    expect(card).toHaveTextContent("Contrato original");
    expect(card).toHaveTextContent("01/01/2025 – 31/05/2025");
    expect(card).toHaveTextContent("100.0000");
  });

  it("versão criada por aditivo diz a origem e não tem o selo", () => {
    render(
      <ul>
        <VersionCard version={timelineFixture.versions[1]} eventTypes={["ADITIVO_LPU"]} />
      </ul>,
    );
    const card = screen.getByRole("listitem");
    expect(card).toHaveTextContent("Aditivo de preço (LPU)");
    expect(card).toHaveTextContent("em diante");
    expect(within(card).queryByText("Vigente na competência")).not.toBeInTheDocument();
  });

  it("preço novo vindo da tabela de LPU mostra o número do aditivo", () => {
    render(
      <ul>
        <VersionCard version={timelineFixture.versions[1]} eventTypes={[]} />
      </ul>,
    );
    expect(screen.getByRole("listitem")).toHaveTextContent("Aditivo nº 1 (LPU)");
  });
});
