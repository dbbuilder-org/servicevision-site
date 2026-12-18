import { describe, it, expect, vi, beforeEach } from "vitest";
import type { NextRequest } from "next/server";

// Mock the Anthropic SDK before importing the route
const { mockCreate } = vi.hoisted(() => ({ mockCreate: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create: mockCreate };
  },
}));

import { POST } from "@/app/api/ai-chat/route";

function makeRequest(body: Record<string, unknown>) {
  return new Request("http://localhost/api/ai-chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as unknown as NextRequest;
}

beforeEach(() => {
  mockCreate.mockReset();
});

describe("POST /api/ai-chat", () => {
  it("returns 400 without a userMessage", async () => {
    const res = await POST(makeRequest({ messages: [] }));
    expect(res.status).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("calls a current model, not the retired Claude 3.5 Haiku", async () => {
    mockCreate.mockResolvedValue({ content: [{ type: "text", text: "Hi" }] });
    await POST(makeRequest({ messages: [], userMessage: "Hello" }));
    const params = mockCreate.mock.calls[0][0];
    expect(params.model).toBe("claude-haiku-5-5");
    expect(params.max_tokens).toBeGreaterThanOrEqual(1024);
  });

  it("returns the text when the reply starts with a thinking block", async () => {
    mockCreate.mockResolvedValue({
      content: [
        { type: "thinking", thinking: "", signature: "sig" },
        { type: "text", text: "We build custom software and AI solutions." },
      ],
    });
    const res = await POST(makeRequest({ messages: [], userMessage: "What do you do?" }));
    expect(res.status).toBe(200);
    expect((await res.json()).message).toBe("We build custom software and AI solutions.");
  });

  it("maps prior turns to user and assistant roles and appends the new message", async () => {
    mockCreate.mockResolvedValue({ content: [{ type: "text", text: "Sure" }] });
    await POST(
      makeRequest({
        messages: [
          { type: "user", content: "Hi" },
          { type: "ai", content: "Hello! How can I help?" },
        ],
        userMessage: "Tell me more",
      })
    );
    expect(mockCreate.mock.calls[0][0].messages).toEqual([
      { role: "user", content: "Hi" },
      { role: "assistant", content: "Hello! How can I help?" },
      { role: "user", content: "Tell me more" },
    ]);
  });

  it("falls back to an apology when no text comes back", async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: "thinking", thinking: "", signature: "sig" }],
    });
    const res = await POST(makeRequest({ messages: [], userMessage: "Hello" }));
    expect((await res.json()).message).toMatch(/couldn't generate a response/);
  });

  it("returns 500 when the API call fails", async () => {
    mockCreate.mockRejectedValue(new Error("model not found"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await POST(makeRequest({ messages: [], userMessage: "Hello" }));
    expect(res.status).toBe(500);
  });
});
