/**
 * Mentor chat UI.
 *
 * Client component that streams the supervisor's responses via
 * Server-Sent Events. The page is auth-gated by the
 * (authenticated) layout — the API route itself also re-verifies
 * the session cookie.
 */
"use client";

import { useEffect, useRef, useState } from "react";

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

export function MentorChat() {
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
  }, [turns]);

  async function send() {
    const message = input.trim();
    if (!message || streaming) return;
    setInput("");
    setError(null);
    setRouteLabel(null);
    setCostLabel(null);

    // Optimistic user turn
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
        body: JSON.stringify({ message, threadId }),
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
      // Annotate the assistant turn with the metadata at the end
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
    <div className="flex h-[calc(100vh-160px)] flex-col">
      <div
        ref={scrollRef}
        className="flex-1 space-y-4 overflow-y-auto rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        {turns.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-slate-500">
            <p className="text-lg font-medium">Hi! I&apos;m your AI Mentor.</p>
            <p className="mt-2 max-w-md text-sm">
              Ask me about study, work, or scholarship opportunities abroad. I can search the
              database, check your applications, or explain platform policies.
            </p>
          </div>
        ) : (
          turns.map((turn, i) => (
            <Turn key={i} turn={turn} />
          ))
        )}
        {streaming && (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-brand-500" />
            <span>Thinking...</span>
          </div>
        )}
      </div>
      {(routeLabel || costLabel) && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {routeLabel && <span className="rounded bg-slate-100 px-2 py-0.5 dark:bg-slate-800">Routed to: {routeLabel}</span>}
          {costLabel && <span className="rounded bg-slate-100 px-2 py-0.5 dark:bg-slate-800">Cost: {costLabel}</span>}
        </div>
      )}
      {error && (
        <p className="mt-2 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className="mt-4 flex gap-2"
      >
        <label htmlFor="mentor-message" className="sr-only">
          Message
        </label>
        <input
          id="mentor-message"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask me anything..."
          maxLength={4000}
          disabled={streaming}
          className="input flex-1"
        />
        <button
          type="submit"
          disabled={streaming || !input.trim()}
          className="btn-primary disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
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
      // Visual signal: a tool was used. Could be displayed; kept lightweight.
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
      // already handled at end-of-stream
      return;
  }
}

function Turn({ turn }: { turn: ChatTurn }) {
  const isUser = turn.role === "user";
  return (
    <div
      className={`flex ${isUser ? "justify-end" : "justify-start"}`}
      aria-label={isUser ? "Your message" : "Assistant message"}
    >
      <div
        className={`max-w-2xl rounded-lg p-3 text-sm ${
          isUser
            ? "bg-brand-500 text-white"
            : "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100"
        }`}
      >
        <p className="whitespace-pre-wrap">{turn.content}</p>
        {turn.citations.length > 0 && (
          <ul className="mt-2 space-y-1 border-t border-slate-300 pt-2 text-xs dark:border-slate-700">
            {turn.citations.map((c) => (
              <li key={`${c.kind}-${c.id}`}>
                <a className="underline" href={c.href}>
                  {c.label}
                </a>
              </li>
            ))}
          </ul>
        )}
        {!isUser && (turn.costUsd !== undefined || turn.subAgent) && (
          <div className="mt-2 text-[10px] uppercase tracking-wide text-slate-500">
            {turn.subAgent && <span>via {turn.subAgent}</span>}
            {turn.costUsd !== undefined && <span className="ml-2">${turn.costUsd.toFixed(6)}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
