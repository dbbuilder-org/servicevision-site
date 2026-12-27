import { describe, it, expect, vi, afterEach } from "vitest";
import { Resend } from "resend";
import ContactEmail from "@/emails/ContactEmail";

// Uses the real Resend client (not the mock in contact-api.test.ts), so it fails
// if resend can't load @react-email/render to turn the template into HTML.
describe("contact email through the real Resend client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("renders the React template to HTML before sending", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "msg_1" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const resend = new Resend("re_test_key");
    const { error } = await resend.emails.send({
      from: "test@example.com",
      to: "inbox@example.com",
      subject: "Test",
      react: ContactEmail({ name: "Jane", email: "jane@example.com", message: "Hello there" }),
    });

    expect(error).toBeNull();
    const sent = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(sent.html).toContain("Hello there");
  });
});
