import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the resend module before importing the route
vi.mock("@/lib/resend", () => ({
  getResend: vi.fn(),
}));

import { POST } from "@/app/api/contact/route";
import { getResend } from "@/lib/resend";
import { resetRateLimit } from "@/lib/contact-guard";

const mockSend = vi.fn();

function makeRequest(body: Record<string, unknown>, ip = "203.0.113.1") {
  return new Request("http://localhost/api/contact", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-real-ip": ip },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  resetRateLimit();
  vi.mocked(getResend).mockReturnValue({ emails: { send: mockSend } } as never);
  // Default: reCAPTCHA passes
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      json: () => Promise.resolve({ success: true, score: 0.9, action: "contact", hostname: "servicevisionai.com" }),
    })
  );
});

describe("POST /api/contact", () => {
  describe("validation", () => {
    it("returns 400 when name is missing", async () => {
      const res = await POST(makeRequest({ email: "a@b.com", message: "Hello" }));
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error).toMatch(/required/i);
    });

    it("returns 400 when email is missing", async () => {
      const res = await POST(makeRequest({ name: "Jane", message: "Hello" }));
      expect(res.status).toBe(400);
    });

    it("returns 400 when message is missing", async () => {
      const res = await POST(makeRequest({ name: "Jane", email: "a@b.com" }));
      expect(res.status).toBe(400);
    });

    it("returns 400 for invalid email format", async () => {
      const res = await POST(makeRequest({ name: "Jane", email: "not-an-email", message: "Hi" }));
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error).toMatch(/valid email/i);
    });
  });

  describe("reCAPTCHA", () => {
    it("returns 400 when reCAPTCHA score is too low", async () => {
      process.env.RECAPTCHA_V3_SECRET_KEY = "test-secret";
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          json: () => Promise.resolve({ success: true, score: 0.2, action: "contact", hostname: "servicevisionai.com" }),
        })
      );

      const res = await POST(
        makeRequest({ name: "Jane", email: "a@b.com", message: "Hi", recaptchaToken: "bad-token" })
      );
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error).toMatch(/came from a person/i);

      delete process.env.RECAPTCHA_V3_SECRET_KEY;
    });

    it("refuses a message with no token once the secret is configured", async () => {
      process.env.RECAPTCHA_V3_SECRET_KEY = "test-secret";
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      const res = await POST(makeRequest({ name: "Jane", email: "a@b.com", message: "Hi" }));
      expect(res.status).toBe(400);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(mockSend).not.toHaveBeenCalled();
      delete process.env.RECAPTCHA_V3_SECRET_KEY;
    });

    it("refuses a token issued for another action", async () => {
      process.env.RECAPTCHA_V3_SECRET_KEY = "test-secret";
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          json: () => Promise.resolve({ success: true, score: 0.9, action: "login", hostname: "servicevisionai.com" }),
        })
      );
      const res = await POST(
        makeRequest({ name: "Jane", email: "a@b.com", message: "Hi", recaptchaToken: "t" })
      );
      expect(res.status).toBe(400);
      delete process.env.RECAPTCHA_V3_SECRET_KEY;
    });

    it("refuses a token issued on another site", async () => {
      process.env.RECAPTCHA_V3_SECRET_KEY = "test-secret";
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          json: () => Promise.resolve({ success: true, score: 0.9, action: "contact", hostname: "evil.example" }),
        })
      );
      const res = await POST(
        makeRequest({ name: "Jane", email: "a@b.com", message: "Hi", recaptchaToken: "t" })
      );
      expect(res.status).toBe(400);
      delete process.env.RECAPTCHA_V3_SECRET_KEY;
    });

    it("refuses a v2-style answer with no score", async () => {
      process.env.RECAPTCHA_V3_SECRET_KEY = "test-secret";
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({ json: () => Promise.resolve({ success: true }) })
      );
      const res = await POST(
        makeRequest({ name: "Jane", email: "a@b.com", message: "Hi", recaptchaToken: "t" })
      );
      expect(res.status).toBe(400);
      delete process.env.RECAPTCHA_V3_SECRET_KEY;
    });

    it("refuses the message when Google can't be reached", async () => {
      process.env.RECAPTCHA_V3_SECRET_KEY = "test-secret";
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
      const res = await POST(
        makeRequest({ name: "Jane", email: "a@b.com", message: "Hi", recaptchaToken: "t" })
      );
      expect(res.status).toBe(400);
      expect(mockSend).not.toHaveBeenCalled();
      delete process.env.RECAPTCHA_V3_SECRET_KEY;
    });

    it("accepts a good token and sends the message", async () => {
      process.env.RECAPTCHA_V3_SECRET_KEY = "test-secret";
      mockSend.mockResolvedValue({ data: { id: "msg_1" }, error: null });
      const res = await POST(
        makeRequest({ name: "Jane", email: "a@b.com", message: "Hi", recaptchaToken: "good" })
      );
      expect(res.status).toBe(200);
      expect(mockSend).toHaveBeenCalled();
      delete process.env.RECAPTCHA_V3_SECRET_KEY;
    });

    it("skips reCAPTCHA when no secret key is configured", async () => {
      delete process.env.RECAPTCHA_V3_SECRET_KEY;
      mockSend.mockResolvedValue({ data: { id: "msg_1" }, error: null });

      const res = await POST(
        makeRequest({ name: "Jane", email: "a@b.com", message: "Hi", recaptchaToken: "any-token" })
      );
      expect(res.status).toBe(200);
    });
  });

  describe("successful submission", () => {
    beforeEach(() => {
      delete process.env.RECAPTCHA_V3_SECRET_KEY;
      mockSend.mockResolvedValue({ data: { id: "msg_123" }, error: null });
    });

    it("returns 200 with id on success", async () => {
      const res = await POST(
        makeRequest({ name: "Jane", email: "jane@example.com", message: "Hello there" })
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.id).toBe("msg_123");
    });

    it("sends to CONTACT_EMAIL env var", async () => {
      process.env.CONTACT_EMAIL = "custom@example.com";
      await POST(makeRequest({ name: "Jane", email: "a@b.com", message: "Hi" }));
      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({ to: "custom@example.com" })
      );
      delete process.env.CONTACT_EMAIL;
    });

    it("falls back to info@servicevision.io when CONTACT_EMAIL is unset", async () => {
      delete process.env.CONTACT_EMAIL;
      await POST(makeRequest({ name: "Jane", email: "a@b.com", message: "Hi" }));
      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({ to: "info@servicevision.io" })
      );
    });

    it("sets replyTo to the sender's email", async () => {
      await POST(makeRequest({ name: "Jane", email: "jane@example.com", message: "Hi" }));
      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({ replyTo: "jane@example.com" })
      );
    });
  });

  describe("subject line formatting", () => {
    beforeEach(() => {
      delete process.env.RECAPTCHA_V3_SECRET_KEY;
      mockSend.mockResolvedValue({ data: { id: "msg_1" }, error: null });
    });

    it("uses subject field in email subject when provided", async () => {
      await POST(
        makeRequest({ name: "Jane", email: "a@b.com", message: "Hi", subject: "Need a quote" })
      );
      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({ subject: "[Need a quote] from Jane" })
      );
    });

    it("falls back to generic subject when subject is not provided", async () => {
      await POST(makeRequest({ name: "Jane", email: "a@b.com", message: "Hi" }));
      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({ subject: "New contact from Jane" })
      );
    });
  });

  describe("optional fields passed through", () => {
    beforeEach(() => {
      delete process.env.RECAPTCHA_V3_SECRET_KEY;
      mockSend.mockResolvedValue({ data: { id: "msg_1" }, error: null });
    });

    it("passes phone, company, and subject to the email template", async () => {
      await POST(
        makeRequest({
          name: "Jane",
          email: "jane@example.com",
          phone: "+1 555-1234",
          company: "Acme Corp",
          subject: "AI project",
          message: "Let's chat",
        })
      );
      // The react prop passed to send should include all fields
      const callArg = mockSend.mock.calls[0][0];
      expect(callArg.react).toBeDefined();
    });
  });

  describe("resend errors", () => {
    beforeEach(() => {
      delete process.env.RECAPTCHA_V3_SECRET_KEY;
    });

    it("returns 500 when resend returns an error", async () => {
      mockSend.mockResolvedValue({ data: null, error: { message: "API key invalid" } });
      const res = await POST(makeRequest({ name: "Jane", email: "a@b.com", message: "Hi" }));
      expect(res.status).toBe(500);
      const body = await res.json();
      expect(body.error).toMatch(/failed to send/i);
    });
  });

  describe("spam guards", () => {
    beforeEach(() => {
      delete process.env.RECAPTCHA_V3_SECRET_KEY;
      mockSend.mockResolvedValue({ data: { id: "msg_1" }, error: null });
    });

    it("reports success but sends nothing when the hidden field is filled", async () => {
      const res = await POST(
        makeRequest({ name: "Bot", email: "bot@example.com", message: "Buy now", hp_extra: "http://spam.example" })
      );
      expect(res.status).toBe(200);
      expect((await res.json()).success).toBe(true);
      expect(mockSend).not.toHaveBeenCalled();
    });

    it("sends when the hidden field is empty", async () => {
      const res = await POST(makeRequest({ name: "Jane", email: "a@b.com", message: "Hi", hp_extra: "" }));
      expect(res.status).toBe(200);
      expect(mockSend).toHaveBeenCalledTimes(1);
    });

    it("allows 5 messages per visitor in 10 minutes, then returns 429", async () => {
      for (let i = 0; i < 5; i++) {
        const ok = await POST(makeRequest({ name: "Jane", email: "a@b.com", message: `Hi ${i}` }));
        expect(ok.status).toBe(200);
      }
      const limited = await POST(makeRequest({ name: "Jane", email: "a@b.com", message: "Hi again" }));
      expect(limited.status).toBe(429);
      expect(mockSend).toHaveBeenCalledTimes(5);
    });

    it("counts each visitor separately", async () => {
      for (let i = 0; i < 5; i++) {
        await POST(makeRequest({ name: "Jane", email: "a@b.com", message: "Hi" }, "203.0.113.1"));
      }
      const other = await POST(makeRequest({ name: "Sam", email: "s@b.com", message: "Hi" }, "203.0.113.2"));
      expect(other.status).toBe(200);
    });

    it("doesn't count requests that fail validation", async () => {
      for (let i = 0; i < 6; i++) {
        await POST(makeRequest({ name: "Jane", email: "not-an-email", message: "Hi" }));
      }
      const res = await POST(makeRequest({ name: "Jane", email: "a@b.com", message: "Hi" }));
      expect(res.status).toBe(200);
    });

    it("keys the limit on Cloudflare's visitor address when present", async () => {
      const viaCloudflare = (visitor: string) =>
        new Request("http://localhost/api/contact", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-real-ip": "172.70.0.1", // the Cloudflare edge, shared by visitors
            "cf-connecting-ip": visitor,
          },
          body: JSON.stringify({ name: "Jane", email: "a@b.com", message: "Hi" }),
        });
      for (let i = 0; i < 5; i++) await POST(viaCloudflare("198.51.100.7"));
      expect((await POST(viaCloudflare("198.51.100.7"))).status).toBe(429);
      expect((await POST(viaCloudflare("198.51.100.8"))).status).toBe(200);
    });

    it("doesn't count messages that fail reCAPTCHA", async () => {
      process.env.RECAPTCHA_V3_SECRET_KEY = "test-secret";
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({ json: () => Promise.resolve({ success: false }) })
      );
      for (let i = 0; i < 6; i++) {
        await POST(makeRequest({ name: "Jane", email: "a@b.com", message: "Hi", recaptchaToken: "expired" }));
      }
      delete process.env.RECAPTCHA_V3_SECRET_KEY;
      const res = await POST(makeRequest({ name: "Jane", email: "a@b.com", message: "Hi" }));
      expect(res.status).toBe(200);
    });

    it("URL-encodes the reCAPTCHA token sent to Google", async () => {
      process.env.RECAPTCHA_V3_SECRET_KEY = "test-secret";
      const fetchMock = vi.fn().mockResolvedValue({
        json: () => Promise.resolve({ success: true, score: 0.9, action: "contact", hostname: "servicevisionai.com" }),
      });
      vi.stubGlobal("fetch", fetchMock);
      await POST(makeRequest({ name: "Jane", email: "a@b.com", message: "Hi", recaptchaToken: "a&secret=x" }));
      const sent = new URLSearchParams(String(fetchMock.mock.calls[0][1].body));
      expect(sent.get("response")).toBe("a&secret=x");
      expect(sent.getAll("secret")).toEqual(["test-secret"]);
      delete process.env.RECAPTCHA_V3_SECRET_KEY;
    });
  });
});
