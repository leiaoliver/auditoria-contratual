import { render, screen } from "@testing-library/react";
import { exceptionFixture } from "@/test/fixtures";
import { ExceptionCard } from "./exception-card";

describe("ExceptionCard", () => {
  it("resume a exceção e leva ao workspace", () => {
    render(<ExceptionCard exception={exceptionFixture} href="/exceptions/e1" />);
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/exceptions/e1");
    expect(link).toHaveTextContent("Divergência de cobrança");
    expect(link).toHaveTextContent("CT-001");
    expect(link).toHaveTextContent("Boletim B-001-01 · MAN-01");
    expect(link).toHaveTextContent("15/03/2025");
    expect(link).toHaveTextContent("+R$ 125,00");
  });

  it("marca o item selecionado e mostra o status quando já decidido", () => {
    render(<ExceptionCard exception={{ ...exceptionFixture, status: "DISMISSED" }} href="/x" active />);
    expect(screen.getByRole("link")).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("Descartada")).toBeInTheDocument();
  });
});
