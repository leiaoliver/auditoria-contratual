import { render } from "@testing-library/react";
import { Icon } from "./icon";

describe("Icon", () => {
  it("usa o SVG do Figma e é decorativo", () => {
    const { container } = render(<Icon name="approve" />);
    const img = container.querySelector("img");
    expect(img).toHaveAttribute("src", expect.stringContaining("approve.svg"));
    expect(img).toHaveAttribute("alt", "");
  });
});
