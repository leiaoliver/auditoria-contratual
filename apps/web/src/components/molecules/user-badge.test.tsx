import { render, screen } from "@testing-library/react";
import { UserBadge } from "./user-badge";

describe("UserBadge", () => {
  it("mostra nome, papel e regional sem permitir troca", () => {
    render(<UserBadge name="Auditora Sul" role="AUDITOR" regional="SUL" />);
    expect(screen.getByText("Auditora Sul")).toBeInTheDocument();
    expect(screen.getByText("Auditor")).toBeInTheDocument();
    expect(screen.getByText("Regional SUL")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });
});
