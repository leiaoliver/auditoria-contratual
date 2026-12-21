import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "./sheet";

describe("Sheet", () => {
  it("abre o painel lateral e fecha com Esc", async () => {
    render(
      <Sheet>
        <SheetTrigger>Perguntar</SheetTrigger>
        <SheetContent>
          <SheetTitle>Perguntar ao contrato</SheetTitle>
          <SheetDescription>Q&A</SheetDescription>
        </SheetContent>
      </Sheet>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Perguntar" }));
    expect(screen.getByRole("dialog", { name: "Perguntar ao contrato" })).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
