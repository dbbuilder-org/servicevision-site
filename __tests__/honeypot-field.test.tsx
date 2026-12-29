import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { createRef } from "react";
import HoneypotField from "@/components/HoneypotField";

describe("HoneypotField", () => {
  it("is hidden from people and skipped by the keyboard", () => {
    const ref = createRef<HTMLInputElement>();
    const { container } = render(<HoneypotField ref={ref} />);
    const wrapper = container.firstElementChild as HTMLElement;
    expect(wrapper.getAttribute("aria-hidden")).toBe("true");
    expect(wrapper.style.left).toBe("-10000px");
    expect(ref.current?.name).toBe("hp_extra");
    expect(ref.current?.tabIndex).toBe(-1);
    expect(ref.current?.value).toBe("");
  });
});
