import { render, screen } from "@testing-library/react";
import { Label } from "./label";

describe("Label", () => {
  it("associa o rótulo ao campo", () => {
    render(
      <>
        <Label htmlFor="email">E-mail</Label>
        <input id="email" />
      </>,
    );
    expect(screen.getByLabelText("E-mail")).toBeInTheDocument();
  });
});
