import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the Google Generative AI class so tests don't require a real API key.
// We only care about which model name is requested and that the helper returns
// an instance — the actual API call is covered by the scripts/test-gemini smoke test.
const mockChatGoogleGenerativeAI = vi.fn();
vi.mock("@langchain/google-genai", () => ({
  ChatGoogleGenerativeAI: class {
    model: string;
    temperature: number;
    maxRetries: number;
    apiKey?: string;

    constructor(opts: { model: string; temperature: number; maxRetries: number; apiKey?: string }) {
      this.model = opts.model;
      this.temperature = opts.temperature;
      this.maxRetries = opts.maxRetries;
      this.apiKey = opts.apiKey;
      mockChatGoogleGenerativeAI(opts);
    }
  },
}));

import { getDefaultModel, getProModel } from "@/lib/llm";

describe("LLM helper", () => {
  beforeEach(() => {
    mockChatGoogleGenerativeAI.mockClear();
    // NODE_ENV is readonly; override via type assertion for testing.
    (process.env as Record<string, string>).NODE_ENV = "test";
  });

  it("returns a default model instance", () => {
    const model = getDefaultModel();
    expect(model).toBeDefined();
  });

  it("returns a pro model instance", () => {
    const model = getProModel();
    expect(model).toBeDefined();
  });

  it("uses Gemini 2.5 Flash as default model name", () => {
    const model = getDefaultModel() as unknown as { model: string };
    expect(model.model).toBe("gemini-2.5-flash");
  });

  it("uses Gemini 2.5 Pro as escalation model name", () => {
    const model = getProModel() as unknown as { model: string };
    expect(model.model).toBe("gemini-2.5-pro");
  });

  it("uses low temperature for deterministic responses", () => {
    const model = getDefaultModel() as unknown as { temperature: number };
    expect(model.temperature).toBeLessThanOrEqual(0.3);
  });

  it("forwards API key from environment in dev mode", () => {
    process.env.GOOGLE_API_KEY = "test-key-from-env";
    const model = getDefaultModel() as unknown as { apiKey?: string };
    expect(model.apiKey).toBe("test-key-from-env");
    delete process.env.GOOGLE_API_KEY;
  });
});
