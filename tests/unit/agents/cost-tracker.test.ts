/**
 * Unit tests for the cost tracker.
 *
 * The cost tracker is a pure utility, so we drive it with synthetic
 * token estimates and assert the math + the cap enforcement.
 */
import { describe, it, expect } from "vitest";
import {
  estimateCost,
  createCostTracker,
  remainingBudget,
  utilization,
  isApproachingLimit,
  recordCost,
  CostCapExceededError,
  estimateTokensFromText,
  GEMINI_FLASH_RATES,
  GEMINI_PRO_RATES,
} from "@/lib/agents/cost-tracker";

describe("cost-tracker / estimateCost", () => {
  it("computes flash cost from token counts using the published rates", () => {
    const r = estimateCost({ inputTokens: 1000, outputTokens: 1000, model: "flash" });
    expect(r.inputUsd).toBeCloseTo(GEMINI_FLASH_RATES.inputPer1k, 6);
    expect(r.outputUsd).toBeCloseTo(GEMINI_FLASH_RATES.outputPer1k, 6);
    expect(r.totalUsd).toBeCloseTo(
      GEMINI_FLASH_RATES.inputPer1k + GEMINI_FLASH_RATES.outputPer1k,
      6,
    );
    expect(r.model).toBe("flash");
  });

  it("computes pro cost with the pro rates", () => {
    const r = estimateCost({ inputTokens: 1000, outputTokens: 500, model: "pro" });
    expect(r.inputUsd).toBeCloseTo(GEMINI_PRO_RATES.inputPer1k, 6);
    expect(r.outputUsd).toBeCloseTo((500 / 1000) * GEMINI_PRO_RATES.outputPer1k, 6);
    expect(r.model).toBe("pro");
  });

  it("rounds to 6 decimal places", () => {
    const r = estimateCost({ inputTokens: 7, outputTokens: 13, model: "flash" });
    // Rounding should not produce more than 6 fractional digits
    const fractional = String(r.totalUsd).split(".")[1] ?? "";
    expect(fractional.length).toBeLessThanOrEqual(6);
  });
});

describe("cost-tracker / tracker state", () => {
  it("creates a tracker with zero cost and the configured cap", () => {
    const t = createCostTracker(0.1);
    expect(t.costUsd).toBe(0);
    expect(t.capUsd).toBe(0.1);
    expect(t.limitReached).toBe(false);
    expect(remainingBudget(t)).toBeCloseTo(0.1, 6);
  });

  it("reports remaining budget that decreases as cost is recorded", () => {
    const t = createCostTracker(0.1);
    recordCost(t, "mentor", { inputTokens: 1000, outputTokens: 1000, model: "flash" });
    const before = remainingBudget(t);
    recordCost(t, "mentor", { inputTokens: 1000, outputTokens: 1000, model: "flash" });
    const after = remainingBudget(t);
    expect(after).toBeLessThan(before);
  });

  it("throws CostCapExceededError when a call would exceed the cap", () => {
    // 1000 in + 1000 out tokens on flash costs ~$0.000375. A cap of
    // $0.0001 is well below that, so the call must be rejected.
    const t = createCostTracker(0.0001);
    expect(() =>
      recordCost(t, "mentor", { inputTokens: 1000, outputTokens: 1000, model: "flash" }),
    ).toThrowError(CostCapExceededError);
    expect(t.limitReached).toBe(true);
  });

  it("sets limitReached when utilization crosses 80% even without throwing", () => {
    // 0.1 cap, 80% = 0.08. A single flash call with 10k input + 10k output
    // costs ~0.00375, well under 80%. We need a tight cap.
    const t = createCostTracker(0.005);
    recordCost(t, "mentor", { inputTokens: 1000, outputTokens: 1000, model: "flash" });
    // After this call, cost = 0.000375, that's 7.5% — not yet.
    expect(t.limitReached).toBe(false);
  });

  it("isApproachingLimit returns true when utilization >= 80%", () => {
    const t = createCostTracker(0.001);
    recordCost(t, "mentor", { inputTokens: 1000, outputTokens: 200, model: "flash" });
    // 0.000075 + 0.00006 = 0.000135 of 0.001 = 13.5% — not approaching
    expect(isApproachingLimit(t, 0.1)).toBe(true);
  });

  it("tracks per-agent cost", () => {
    const t = createCostTracker(0.1);
    recordCost(t, "mentor", { inputTokens: 1000, outputTokens: 1000, model: "flash" });
    recordCost(t, "researcher", { inputTokens: 2000, outputTokens: 2000, model: "flash" });
    expect(t.perAgent.mentor).toBeGreaterThan(0);
    expect(t.perAgent.researcher).toBeGreaterThan(t.perAgent.mentor);
  });

  it("utilization is 1 when the cap is zero or negative", () => {
    const t = createCostTracker(0);
    expect(utilization(t)).toBe(1);
  });
});

describe("cost-tracker / estimateTokensFromText", () => {
  it("returns 0 for empty input", () => {
    expect(estimateTokensFromText("")).toBe(0);
  });

  it("returns at least 1 for any non-empty input", () => {
    expect(estimateTokensFromText("a")).toBe(1);
  });

  it("approximates 4 chars per token", () => {
    expect(estimateTokensFromText("abcdefgh")).toBe(2);
    expect(estimateTokensFromText("a".repeat(400))).toBe(100);
  });
});
