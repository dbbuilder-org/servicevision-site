import { describe, it, expect, vi, beforeEach } from "vitest";

describe("recaptcha-client", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    document.head.innerHTML = "";
    delete (window as unknown as { grecaptcha?: unknown }).grecaptcha;
  });

  it("returns an empty token and loads nothing when no v3 key is set", async () => {
    vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_V3_SITE_KEY", "");
    const { getRecaptchaToken } = await import("@/lib/recaptcha-client");
    await expect(getRecaptchaToken()).resolves.toBe("");
    expect(document.head.querySelector("script")).toBeNull();
  });

  it("loads Google's v3 script once and asks for a token for the contact action", async () => {
    vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_V3_SITE_KEY", "site-key-1");
    const execute = vi.fn().mockResolvedValue("token-abc");
    const { getRecaptchaToken, preloadRecaptcha } = await import("@/lib/recaptcha-client");

    preloadRecaptcha();
    const pending = getRecaptchaToken();
    const scripts = document.head.querySelectorAll("script");
    expect(scripts).toHaveLength(1);
    expect(scripts[0].getAttribute("src")).toBe("https://www.google.com/recaptcha/api.js?render=site-key-1");

    (window as unknown as { grecaptcha: unknown }).grecaptcha = { ready: (cb: () => void) => cb(), execute };
    scripts[0].dispatchEvent(new Event("load"));

    await expect(pending).resolves.toBe("token-abc");
    expect(execute).toHaveBeenCalledWith("site-key-1", { action: "contact" });
  });

  it("fails with a readable message when Google's script can't load", async () => {
    vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_V3_SITE_KEY", "site-key-1");
    const { getRecaptchaToken } = await import("@/lib/recaptcha-client");
    const pending = getRecaptchaToken();
    document.head.querySelector("script")!.dispatchEvent(new Event("error"));
    await expect(pending).rejects.toThrow(/spam check couldn't load/);
  });
});
