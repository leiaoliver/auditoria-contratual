import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Textarea } from "./textarea";

describe("Textarea", () => {
  it("aceita texto em várias linhas", async () => {
    render(<Textarea aria-label="Comentário" />);
    await userEvent.type(screen.getByLabelText("Comentário"), "linha 1{enter}linha 2");
    expect(screen.getByLabelText("Comentário")).toHaveValue("linha 1\nlinha 2");
  });
});
