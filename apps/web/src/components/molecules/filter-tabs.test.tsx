import { render, screen } from "@testing-library/react";
import { FilterTabs } from "./filter-tabs";

describe("FilterTabs", () => {
  it("lista as abas e marca a ativa", () => {
    render(
      <FilterTabs
        label="Status"
        tabs={[
          { label: "Abertas", href: "/exceptions?status=OPEN", active: true },
          { label: "Todas", href: "/exceptions", active: false },
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: "Abertas" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Todas" })).not.toHaveAttribute("aria-current");
  });
});
