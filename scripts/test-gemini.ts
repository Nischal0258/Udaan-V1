/**
 * Smoke test for the Gemini API key.
 *
 * Run with:  npm run test:gemini
 *
 * Exits 0 on success, 1 on failure.
 * Used as a first-time setup verification step in WP-1.
 */
import "dotenv/config";
import { getDefaultModel } from "../src/lib/llm";
import { HumanMessage } from "@langchain/core/messages";

async function main(): Promise<void> {
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    console.error("[FAIL] GOOGLE_API_KEY is not set in .env.local");
    console.error("Get one at https://aistudio.google.com/apikey");
    process.exit(1);
  }

  console.info("[INFO] Calling Gemini 2.5 Flash...");

  try {
    const model = getDefaultModel();
    const response = await model.invoke([new HumanMessage("Reply with exactly: PONG")]);

    const text = typeof response.content === "string" ? response.content : "";
    console.info(`[INFO] Response: ${text.trim()}`);

    if (text.includes("PONG")) {
      console.info("[PASS] Gemini API key is valid.");
      process.exit(0);
    }

    console.warn("[WARN] Got a response but it did not contain the expected PONG token.");
    process.exit(1);
  } catch (err) {
    console.error("[FAIL] Gemini call failed:", err);
    process.exit(1);
  }
}

main();
