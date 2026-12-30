import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";

// Render Script as a plain <script> so querySelector can find it
vi.mock("next/script", () => ({
  default: ({ src, ...rest }: { src?: string; "data-domain"?: string }) => (
    <script src={src} data-domain={rest["data-domain"]} />
  ),
}));

describe("PlausibleAnalytics", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
  });

  it("renders nothing when NEXT_PUBLIC_PLAUSIBLE_DOMAIN is not set", async () => {
    vi.stubEnv("NEXT_PUBLIC_PLAUSIBLE_DOMAIN", "");
    const { default: PlausibleAnalytics } = await import("@/components/PlausibleAnalytics");
    const { container } = render(<PlausibleAnalytics />);
    expect(container.innerHTML).toBe("");
  });

  it("loads the group's Plausible script for the configured domain", async () => {
    vi.stubEnv("NEXT_PUBLIC_PLAUSIBLE_DOMAIN", "servicevisionai.com");
    const { default: PlausibleAnalytics } = await import("@/components/PlausibleAnalytics");
    const { container } = render(<PlausibleAnalytics />);
    const script = container.querySelector("script");
    expect(script?.getAttribute("src")).toBe("https://analytics.servicevision.io/js/script.js");
    expect(script?.getAttribute("data-domain")).toBe("servicevisionai.com");
  });

  it("loads nothing from Google", async () => {
    vi.stubEnv("NEXT_PUBLIC_PLAUSIBLE_DOMAIN", "servicevisionai.com");
    const { default: PlausibleAnalytics } = await import("@/components/PlausibleAnalytics");
    const { container } = render(<PlausibleAnalytics />);
    expect(container.innerHTML).not.toMatch(/google/i);
  });
});
