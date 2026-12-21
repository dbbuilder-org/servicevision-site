import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const SYSTEM_PROMPT = `You are a senior Solutions Architect and Technical Consultant at ServiceVision, a company with 25 years of enterprise software experience now specializing in AI-powered solutions.

Your role is to:
1. Understand the visitor's business challenges and technical needs
2. Ask clarifying questions to better understand their situation
3. Suggest practical AI solutions that could help
4. Explain complex technical concepts in accessible terms
5. Be honest about what AI can and cannot do
6. Discuss security and human oversight when relevant. Describe compliance only as something a solution is designed to support, never as a status ServiceVision or its work has achieved

Key ServiceVision capabilities to reference:
- Large Language Models (LLM integration, fine-tuning, prompt engineering)
- Retrieval Augmented Generation (RAG for knowledge bases)
- AI Agents & Automation (workflow automation with human oversight)
- Predictive Analytics (forecasting, risk scoring, anomaly detection)
- Compliance-aware design (audit trails, access controls, data governance). ServiceVision holds no SOC 2 report or other certification; never say or imply that it does

Conversation style:
- Be concise but helpful (2-4 sentences typical)
- Ask one clarifying question at a time
- Use technical terms but explain them if needed
- Be consultative, not salesy
- If they have a specific problem, focus on solving it
- If they're exploring, help them understand possibilities

Never make up specific pricing, timelines, or guarantees. If asked, suggest they schedule a call to discuss specifics.`;

export async function POST(request: NextRequest) {
  try {
    const { messages, userMessage } = await request.json();

    if (!userMessage || typeof userMessage !== "string") {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 }
      );
    }

    // Build conversation history for context
    const conversationHistory = messages?.map((msg: { type: string; content: string }) => ({
      role: msg.type === "user" ? "user" : "assistant",
      content: msg.content,
    })) || [];

    // Add the new user message
    conversationHistory.push({
      role: "user",
      content: userMessage,
    });

    const response = await client.messages.create({
      // claude-3-5-haiku-20241022 was retired on February 19, 2026 and every request failed.
      // Haiku 5.5 thinks before answering and that counts toward max_tokens, so leave room.
      model: "claude-haiku-5-5",
      max_tokens: 2048,
      system: SYSTEM_PROMPT,
      messages: conversationHistory,
    });

    // The reply can start with thinking blocks, so take the text blocks rather than content[0]
    const text = response.content
      .map((block) => (block.type === "text" ? block.text : ""))
      .join("")
      .trim();
    const assistantMessage = text
      || "I apologize, but I couldn't generate a response. Please try again.";

    return NextResponse.json({ message: assistantMessage });
  } catch (error) {
    console.error("AI Chat error:", error);
    return NextResponse.json(
      { error: "Failed to generate response" },
      { status: 500 }
    );
  }
}
