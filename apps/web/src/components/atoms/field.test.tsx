import { render, screen } from "@testing-library/react";
import { Field, FieldDescription, FieldError, FieldLabel } from "./field";

describe("Field", () => {
  it("liga rótulo e campo e mostra a descrição", () => {
    render(
      <Field>
        <FieldLabel htmlFor="c">Comentário</FieldLabel>
        <input id="c" />
        <FieldDescription>Mínimo de 10 caracteres.</FieldDescription>
      </Field>,
    );
    expect(screen.getByLabelText("Comentário")).toBeInTheDocument();
    expect(screen.getByText("Mínimo de 10 caracteres.")).toBeInTheDocument();
  });

  it("erro é anunciado; sem erro, nada aparece", () => {
    const { rerender } = render(<FieldError>Explique o motivo.</FieldError>);
    expect(screen.getByRole("alert")).toHaveTextContent("Explique o motivo.");
    rerender(<FieldError />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
