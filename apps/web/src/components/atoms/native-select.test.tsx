import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NativeSelect, NativeSelectOption } from "./native-select";

describe("NativeSelect", () => {
  it("permite escolher uma opção e envia pelo name", async () => {
    render(
      <form aria-label="filtro">
        <NativeSelect aria-label="Motivo" name="reason" defaultValue="">
          <NativeSelectOption value="">Selecione</NativeSelectOption>
          <NativeSelectOption value="OTHER">Outro</NativeSelectOption>
        </NativeSelect>
      </form>,
    );
    await userEvent.selectOptions(screen.getByLabelText("Motivo"), "OTHER");
    const form = screen.getByRole("form", { name: "filtro" }) as HTMLFormElement;
    expect(new FormData(form).get("reason")).toBe("OTHER");
  });
});
