"use client";

import { useRef, useState } from "react";
import { BASE_PATH } from "@/lib/api";

interface Msg {
  role: "user" | "assistant";
  content: string;
}

const STARTERS = [
  "A 6 kg grinder fell from a scaffold at 9 m onto a walkway. No one was hit. Scope the investigation.",
  "Forklift tipped while turning with a raised load. What physics and evidence do I need?",
  "Pressure vessel relief valve discharged and a fitting became a projectile found 24 m away. Where do I start?",
];

export default function AgentPage() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    const next = [...messages, { role: "user" as const, content: trimmed }];
    setMessages(next);
    setInput("");
    setLoading(true);
    setNotice(null);
    try {
      const res = await fetch(`${BASE_PATH}/api/agent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const data = (await res.json()) as { reply?: string; error?: string; configured?: boolean };
      if (data.error) {
        setNotice(data.error);
      } else {
        if (data.configured === false) {
          setNotice("Live agent not configured — showing the local template. Set ANTHROPIC_API_KEY to enable full analysis.");
        }
        setMessages((m) => [...m, { role: "assistant", content: data.reply || "(no reply)" }]);
      }
    } catch {
      setNotice("Network error reaching the agent.");
    } finally {
      setLoading(false);
      requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight }));
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <p className="eyebrow">AI investigation agent</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Senior investigation lead, on call</h1>
      <p className="mt-3 max-w-2xl text-sm text-[color:var(--color-muted)]">
        Describe the incident. The agent responds with the standard 11-section structure, separates fact from
        assumption, never invents evidence, and flags where specialist validation is required. It is
        decision-support only.
      </p>

      <div className="mt-8 panel flex h-[60vh] flex-col">
        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 && (
            <div className="space-y-3">
              <p className="text-sm text-[color:var(--color-muted)]">Try a starter:</p>
              {STARTERS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="block w-full rounded-lg border border-[color:var(--color-line)] p-3 text-left text-sm text-[color:var(--color-muted)] hover:border-[color:var(--color-amber)] hover:text-[color:var(--color-fg)]"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
              <div
                className={`max-w-[85%] rounded-lg px-4 py-3 text-sm ${
                  m.role === "user"
                    ? "bg-[color:var(--color-amber)]/15 text-[color:var(--color-fg)]"
                    : "bg-[color:var(--color-panel-2)] text-[color:var(--color-fg)]"
                }`}
              >
                <div className="mono mb-1 text-[10px] uppercase tracking-wider text-[color:var(--color-dim)]">
                  {m.role === "user" ? "Investigator" : "Agent"}
                </div>
                <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
              </div>
            </div>
          ))}
          {loading && <div className="mono text-xs text-[color:var(--color-dim)]">Agent is analysing…</div>}
        </div>

        {notice && (
          <div className="border-t border-[color:var(--color-line)] bg-[color:var(--color-yellow)]/10 px-5 py-2 text-xs text-[color:var(--color-yellow)]">
            {notice}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="flex gap-2 border-t border-[color:var(--color-line)] p-3"
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={2}
            placeholder="Describe the incident, the available evidence, and your question…"
            className="flex-1 resize-none rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-3 py-2 text-sm focus:border-[color:var(--color-amber)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="rounded-lg bg-[color:var(--color-amber)] px-5 text-sm font-medium text-[color:var(--color-bg)] hover:bg-[color:var(--color-amber-soft)] disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
