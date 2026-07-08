"use client";

import { useEffect, useRef, useState } from "react";
import { MessageCircle, X } from "lucide-react";

interface Citation {
  kind: "opportunity" | "university" | "document" | "external";
  id: string;
  label: string;
  href: string;
}

interface StreamEvent {
  type: "session_started" | "route" | "tool_call" | "cost" | "message" | "citation" | "done";
  [key: string]: unknown;
}

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
  citations: Citation[];
  costUsd?: number;
  intent?: string;
  subAgent?: string;
}

const THREAD_ID_STORAGE_KEY = "bo-mentor-thread-id";

export function GlobalMentor() {
  const [isOpen, setIsOpen] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [routeLabel, setRouteLabel] = useState<string | null>(null);
  const [costLabel, setCostLabel] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const stored = window.localStorage.getItem(THREAD_ID_STORAGE_KEY);
    if (stored) setThreadId(stored);
  }, []);

  useEffect(() => {
    if (threadId) window.localStorage.setItem(THREAD_ID_STORAGE_KEY, threadId);
  }, [threadId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [turns, isOpen]);

  async function send() {
    const message = input.trim();
    if (!message || streaming) return;
    setInput("");
    setError(null);
    setRouteLabel(null);
    setCostLabel(null);

    setTurns((prev) => [...prev, { role: "user", content: message, citations: [] }]);
    setStreaming(true);

    let assistantText = "";
    const assistantCitations: Citation[] = [];
    let lastIntent: string | undefined;
    let lastSubAgent: string | undefined;
    let lastCost: number | undefined;

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(threadId ? { message, threadId } : { message }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error ?? `Request failed (${res.status})`);
      }
      if (!res.body) throw new Error("No response body");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n\n");
        buf = lines.pop() ?? "";
        for (const block of lines) {
          const line = block.trim();
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (payload === "[DONE]") continue;
          let event: StreamEvent;
          try {
            event = JSON.parse(payload);
          } catch {
            continue;
          }
          handleStreamEvent(
            event,
            (delta) => {
              assistantText += delta;
              setTurns((prev) => {
                const next = [...prev];
                const last = next[next.length - 1];
                if (last && last.role === "assistant") {
                  next[next.length - 1] = {
                    ...last,
                    content: (last.content ?? "") + delta,
                  };
                } else {
                  next.push({ role: "assistant", content: delta, citations: [] });
                }
                return next;
              });
            },
            (citation) => {
              assistantCitations.push(citation);
              setTurns((prev) => {
                const next = [...prev];
                const last = next[next.length - 1];
                if (last && last.role === "assistant") {
                  next[next.length - 1] = {
                    ...last,
                    citations: [...(last.citations ?? []), citation],
                  };
                }
                return next;
              });
            },
            (label) => setRouteLabel(label),
            (cost) => {
              lastCost = cost;
              setCostLabel(`$${cost.toFixed(6)}`);
            },
            (intent) => {
              lastIntent = intent;
            },
            (subAgent) => {
              lastSubAgent = subAgent;
            },
            (newThreadId) => {
              if (newThreadId && !threadId) setThreadId(newThreadId);
            },
          );
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
      setTurns((prev) => [
        ...prev,
        { role: "assistant", content: "Sorry, something went wrong.", citations: [] },
      ]);
    } finally {
      setStreaming(false);
      setTurns((prev) => {
        const next = [...prev];
        const last = next[next.length - 1];
        if (last && last.role === "assistant") {
          next[next.length - 1] = {
            ...last,
            content: last.content || assistantText,
            citations: last.citations ?? assistantCitations,
            costUsd: lastCost,
            intent: lastIntent,
            subAgent: lastSubAgent,
          };
        }
        return next;
      });
    }
  }

  return (
    <>
      {/* Floating Action Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-lg shadow-brand-500/30 transition-all hover:scale-105 hover:bg-brand-700 active:scale-95 ${
          isOpen ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100"
        }`}
        aria-label="Open AI Mentor"
      >
        <MessageCircle className="h-6 w-6" />
      </button>

      {/* Floating Chat Drawer */}
      <div
        className={`fixed bottom-6 right-6 z-50 flex h-[600px] max-h-[calc(100vh-3rem)] w-[400px] max-w-[calc(100vw-3rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl transition-all duration-300 ease-out dark:border-slate-800 dark:bg-slate-900 ${
          isOpen ? "translate-y-0 scale-100 opacity-100" : "pointer-events-none translate-y-8 scale-95 opacity-0"
        }`}
      >
        {/* Chat Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">AI Mentor</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Ask about studies and opportunities</p>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="rounded-full p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Chat Messages */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 space-y-4"
        >
          {turns.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-slate-500">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 text-brand-600 dark:bg-brand-900/30 dark:text-brand-400">
                <MessageCircle className="h-6 w-6" />
              </div>
              <p className="text-sm font-medium">Hi! I&apos;m your AI Mentor.</p>
              <p className="mt-2 max-w-[250px] text-xs">
                I can help you search the database, check your applications, and explain policies while you browse.
              </p>
            </div>
          ) : (
            turns.map((turn, i) => <Turn key={i} turn={turn} />)
          )}
          {streaming && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-brand-500" />
              <span>Thinking...</span>
            </div>
          )}
        </div>

        {/* Status Indicators */}
        {(routeLabel || costLabel) && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50 px-4 py-2 text-[10px] text-slate-500 dark:border-slate-800 dark:bg-slate-900/50">
            {routeLabel && <span className="rounded bg-slate-200 px-1.5 py-0.5 dark:bg-slate-800">Routed: {routeLabel}</span>}
            {costLabel && <span className="rounded bg-slate-200 px-1.5 py-0.5 dark:bg-slate-800">Cost: {costLabel}</span>}
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 px-4 py-2 text-xs text-red-600 dark:bg-red-900/20 dark:text-red-400" role="alert">
            {error}
          </div>
        )}

        {/* Input Area */}
        <div className="border-t border-slate-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask me anything..."
              maxLength={4000}
              disabled={streaming}
              className="flex-1 rounded-full border border-slate-300 bg-slate-50 px-4 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              className="flex h-[38px] items-center justify-center rounded-full bg-brand-600 px-4 text-sm font-medium text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </div>
      </div>
    </>
  );
}

function handleStreamEvent(
  event: StreamEvent,
  onDelta: (delta: string) => void,
  onCitation: (c: Citation) => void,
  onRoute: (label: string) => void,
  onCost: (cost: number) => void,
  onIntent: (intent: string) => void,
  onSubAgent: (subAgent: string) => void,
  onThreadId: (threadId: string) => void,
) {
  switch (event.type) {
    case "session_started":
      if (typeof event.sessionId === "string") onThreadId(event.sessionId);
      return;
    case "route":
      onIntent(String(event.intent));
      onSubAgent(String(event.subAgent));
      onRoute(String(event.subAgent));
      return;
    case "tool_call":
      return;
    case "citation":
      onCitation(event.citation as Citation);
      return;
    case "message":
      if (typeof event.delta === "string") onDelta(event.delta);
      return;
    case "cost":
      if (typeof event.costUsd === "number") onCost(event.costUsd);
      return;
    case "done":
      return;
  }
}

function Turn({ turn }: { turn: ChatTurn }) {
  const isUser = turn.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-2xl p-3 text-sm ${
          isUser
            ? "bg-brand-600 text-white rounded-br-sm"
            : "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100 rounded-bl-sm"
        }`}
      >
        <p className="whitespace-pre-wrap leading-relaxed">{turn.content}</p>
        {turn.citations.length > 0 && (
          <ul className="mt-2 space-y-1 border-t border-slate-300/30 pt-2 text-xs">
            {turn.citations.map((c) => (
              <li key={`${c.kind}-${c.id}`}>
                <a className="underline opacity-80 hover:opacity-100" href={c.href}>
                  {c.label}
                </a>
              </li>
            ))}
          </ul>
        )}
        {!isUser && (turn.costUsd !== undefined || turn.subAgent) && (
          <div className="mt-2 flex items-center justify-between text-[9px] uppercase tracking-wide opacity-50">
            {turn.subAgent && <span>via {turn.subAgent}</span>}
            {turn.costUsd !== undefined && <span>${turn.costUsd.toFixed(6)}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
