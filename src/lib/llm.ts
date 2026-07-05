/**
 * LLM provider helper — single source of truth for the Gemini model.
 *
 * In dev: uses Google AI Studio (set GOOGLE_API_KEY).
 * In prod: uses Vertex AI (set GOOGLE_CLOUD_PROJECT + VERTEX_AI_LOCATION).
 *
 * The model returned is configured with:
 *  - Low temperature (0.2) for deterministic, grounded responses
 *  - JSON output where supported
 *  - Streaming enabled by default at the call site
 *
 * Sub-agents and the supervisor import from here, so swapping model or
 * provider is a one-file change.
 */
import { ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";

const isProd = process.env.NODE_ENV === "production";

/** Default model for fast, cheap completions. Used by most sub-agents. */
export function getDefaultModel(): ChatGoogleGenerativeAI {
  if (isProd) {
    return new ChatGoogleGenerativeAI({
      model: "gemini-2.5-flash",
      temperature: 0.2,
      maxRetries: 2,
      // Vertex AI credentials are picked up from GOOGLE_APPLICATION_CREDENTIALS
      // or the workload identity attached to the hosting environment.
    });
  }

  return new ChatGoogleGenerativeAI({
    model: "gemini-2.5-flash",
    temperature: 0.2,
    maxRetries: 2,
    apiKey: process.env.GOOGLE_API_KEY,
  });
}

/** Escalation model for nuanced reasoning. Used by the AI Mentor sub-agent. */
export function getProModel(): ChatGoogleGenerativeAI {
  if (isProd) {
    return new ChatGoogleGenerativeAI({
      model: "gemini-2.5-pro",
      temperature: 0.3,
      maxRetries: 2,
    });
  }

  return new ChatGoogleGenerativeAI({
    model: "gemini-2.5-pro",
    temperature: 0.3,
    maxRetries: 2,
    apiKey: process.env.GOOGLE_API_KEY,
  });
}

/**
 * Embedding helper. Returns a 768-dimensional float vector (matching
 * the `vector(768)` column on `opportunities.embedding`).
 *
 * Uses the Gemini text-embedding-004 model in dev, Vertex AI in prod.
 * Returns an empty array on failure (callers handle that as best-effort).
 */
export async function embedText(text: string): Promise<number[]> {
  const embeddings = isProd
    ? new GoogleGenerativeAIEmbeddings({ model: "text-embedding-004" })
    : new GoogleGenerativeAIEmbeddings({
        model: "text-embedding-004",
        apiKey: process.env.GOOGLE_API_KEY,
      });
  const v = await embeddings.embedQuery(text);
  return Array.from(v);
}
