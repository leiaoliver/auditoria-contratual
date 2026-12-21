import { render, screen } from "@testing-library/react";
import Link from "next/link";
import userEvent from "@testing-library/user-event";
import { Button } from "./button";
import { Icon } from "./icon";

describe("Button", () => {
  it("renderiza o texto e responde ao clique", async () => {
    const onClick = jest.fn();
    render(<Button onClick={onClick}>Aprovar</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Aprovar" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("desabilitado não dispara o clique", async () => {
    const onClick = jest.fn();
    render(
      <Button disabled onClick={onClick}>
        Aprovar
      </Button>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Aprovar" }));
    expect(onClick).not.toHaveBeenCalled();
  });

  it("o ícone é decorativo e não muda o nome acessível", () => {
    render(
      <Button>
        <Icon name="approve" />
        Aprovar e Notificar
      </Button>,
    );
    expect(screen.getByRole("button", { name: "Aprovar e Notificar" })).toBeInTheDocument();
  });

  it("com asChild, renderiza um link com o visual de botão", () => {
    render(
      <Button asChild variant="link">
        <Link href="/exceptions">Voltar</Link>
      </Button>,
    );
    expect(screen.getByRole("link", { name: "Voltar" })).toHaveAttribute("href", "/exceptions");
  });
});
