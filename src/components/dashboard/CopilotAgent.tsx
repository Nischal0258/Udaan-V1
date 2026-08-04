"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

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

interface CopilotAgentProps {
  isHome?: boolean;
}

export function CopilotAgent({ isHome = false }: CopilotAgentProps) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null);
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
  }, [turns, streaming]);

  async function send() {
    const message = input.trim();
    if (!message || streaming) return;
    setInput("");
    setError(null);

    setTurns((prev) => [...prev, { role: "user", content: message, citations: [] }]);
    setStreaming(true);

    let assistantText = "";
    const assistantCitations: Citation[] = [];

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
          };
        }
        return next;
      });
    }
  }

  return (
    <div className="flex flex-col h-full w-full rounded-[2rem] bg-white/5 backdrop-blur-3xl border border-white/10 shadow-2xl overflow-hidden relative">
      {/* Subtle glow effect inside the agent container */}
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
      
      {/* Header (optional, shown if not home, or always shown with minimal styling) */}
      <div className="flex items-center gap-2 p-6 border-b border-white/5">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white border border-white/20 shadow-[0_0_15px_rgba(255,255,255,0.1)]">
          <Sparkles size={16} />
        </div>
        <span className="font-instrument text-xl tracking-wide">UDAAN Copilot</span>
      </div>

      {/* Chat History */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar"
      >
        {turns.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center opacity-70">
            <Sparkles size={48} className="mb-6 text-white/30" strokeWidth={1} />
            <h2 className={cn(
              "font-instrument tracking-tight",
              isHome ? "text-5xl md:text-6xl mb-4" : "text-3xl mb-2"
            )}>
              How can I help?
            </h2>
            <p className={cn(
              "font-light text-white/50",
              isHome ? "text-lg max-w-md" : "text-sm max-w-[250px]"
            )}>
              Ask me to find internships, review your profile, or explore universities.
            </p>
          </div>
        ) : (
          turns.map((turn, i) => <Turn key={i} turn={turn} />)
        )}
        
        {streaming && (
          <div className="flex items-center gap-2 text-white/50 animate-pulse text-sm">
            <Sparkles size={14} />
            <span>Thinking...</span>
          </div>
        )}
        {error && (
          <div className="text-red-400 text-sm bg-red-400/10 p-3 rounded-lg border border-red-400/20">
            {error}
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-4 bg-black/20 backdrop-blur-md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
          className="relative flex items-center"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Message Copilot..."
            maxLength={4000}
            disabled={streaming}
            className="w-full rounded-2xl bg-white/5 border border-white/10 px-6 py-4 pr-14 text-sm text-white placeholder-white/40 outline-none focus:border-white/30 focus:bg-white/10 transition-all"
          />
          <button
            type="submit"
            disabled={streaming || !input.trim()}
            className="absolute right-2 flex h-10 w-10 items-center justify-center rounded-xl bg-white text-black transition-all hover:bg-gray-200 disabled:opacity-30 disabled:hover:bg-white"
          >
            <ArrowUp size={20} strokeWidth={2.5} />
          </button>
        </form>
      </div>
    </div>
  );
}

function handleStreamEvent(
  event: StreamEvent,
  onDelta: (delta: string) => void,
  onCitation: (c: Citation) => void,
  onThreadId: (threadId: string) => void,
) {
  switch (event.type) {
    case "session_started":
      if (typeof event.sessionId === "string") onThreadId(event.sessionId);
      return;
    case "citation":
      onCitation(event.citation as Citation);
      return;
    case "message":
      if (typeof event.delta === "string") onDelta(event.delta);
      return;
    case "done":
      if (event.status === "failed" && typeof event.assistantMessage === "string") {
        onDelta(`\n\n[Error]: ${event.assistantMessage}`);
      }
      return;
  }
}

function Turn({ turn }: { turn: ChatTurn }) {
  const isUser = turn.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={cn(
          "max-w-[85%] rounded-2xl p-4 text-sm leading-relaxed",
          isUser
            ? "bg-white/10 text-white rounded-br-sm border border-white/5"
            : "bg-transparent text-white/90"
        )}
      >
        <p className="whitespace-pre-wrap">{turn.content}</p>
        {turn.citations.length > 0 && (
          <ul className="mt-4 space-y-2 border-t border-white/10 pt-4">
            {turn.citations.map((c) => (
              <li key={`${c.kind}-${c.id}`}>
                <a className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 text-xs font-medium transition-colors border border-white/10" href={c.href}>
                  {c.label}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
