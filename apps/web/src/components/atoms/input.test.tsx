import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Input } from "./input";

describe("Input", () => {
  it("aceita digitação", async () => {
    render(<Input aria-label="E-mail" />);
    await userEvent.type(screen.getByLabelText("E-mail"), "auditora@x");
    expect(screen.getByLabelText("E-mail")).toHaveValue("auditora@x");
  });
});
