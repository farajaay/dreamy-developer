import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { AGENT_SYSTEM_PROMPT, STANDARD_RESPONSE_STRUCTURE } from "@/lib/methodology";

export const runtime = "nodejs";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";

function localFallback(): string {
  const sections = STANDARD_RESPONSE_STRUCTURE.map((s, i) => `${i + 1}. ${s}`).join("\n");
  return [
    "**The live AI agent is not configured** (no `ANTHROPIC_API_KEY` set), so here is the structured template the agent works to. Fill each section from your evidence:",
    "",
    sections,
    "",
    "Set `ANTHROPIC_API_KEY` in `.env.local` (see `.env.example`) and reload to get full analysis. Everything else in this app — calculators, 3D reconstruction, intake, methodology — works without a key.",
  ].join("\n");
}

export async function POST(req: Request) {
  let messages: ChatMessage[] = [];
  try {
    const body = (await req.json()) as { messages?: ChatMessage[] };
    messages = Array.isArray(body.messages) ? body.messages : [];
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (messages.length === 0) {
    return NextResponse.json({ error: "No messages provided." }, { status: 400 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ reply: localFallback(), configured: false });
  }

  try {
    const client = new Anthropic({ apiKey });
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 4096,
      system: AGENT_SYSTEM_PROMPT,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    });
    const reply = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n");
    return NextResponse.json({ reply, configured: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error calling the model.";
    return NextResponse.json({ error: `Agent error: ${message}` }, { status: 502 });
  }
}
