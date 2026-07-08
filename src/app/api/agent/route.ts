/**
 * POST /api/agent — main entry point for the multi-agent supervisor.
 *
 * Auth-gated: requires a valid session cookie (verified by the auth helper).
 *
 * Body: { message: string, threadId?: string }
 *
 * Response: Server-Sent Events (text/event-stream) of SupervisorEvent
 * records. Each event is one JSON object on a line starting with `data: `.
 * The stream ends with a `done` event and a `data: [DONE]` sentinel.
 */
import { NextRequest } from "next/server";
import { z } from "zod";
import { verifySessionCookie } from "@/lib/auth";
import { runTurnStream, type SupervisorEvent } from "@/lib/agents/supervisor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  message: z.string().min(1).max(10000),
  threadId: z.string().min(1).max(1024).optional().nullable(),
  parentSessionId: z.string().uuid().optional().nullable(),
});

function sseData(event: SupervisorEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export async function POST(req: NextRequest) {
  const cookie = req.cookies.get("bo_session")?.value;
  const session = verifySessionCookie(cookie);
  if (!session) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid_json" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    const errorDetails = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ");
    return new Response(
      JSON.stringify({ error: `invalid_request: ${errorDetails}` }),
      { status: 422, headers: { "content-type": "application/json" } },
    );
  }

  const threadId = parsed.data.threadId ?? `thread-${session.userId}-${Date.now()}`;
  const ip = req.headers.get("x-forwarded-for") ?? null;
  const ua = req.headers.get("user-agent") ?? null;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const event of runTurnStream({
          userId: session.userId,
          threadId,
          userMessage: parsed.data.message,
          parentSessionId: parsed.data.parentSessionId ?? null,
          ipAddress: ip,
          userAgent: ua,
        })) {
          controller.enqueue(encoder.encode(sseData(event)));
        }
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      } catch (e) {
        const errEvent: SupervisorEvent = {
          type: "done",
          status: "failed",
          assistantMessage: e instanceof Error ? e.message : "internal_error",
          costUsd: 0,
          tokenCountIn: 0,
          tokenCountOut: 0,
        };
        controller.enqueue(encoder.encode(sseData(errEvent)));
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      "x-accel-buffering": "no",
    },
  });
}
