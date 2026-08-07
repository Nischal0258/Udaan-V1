/**
 * Per-session cost tracker.
 *
 * The cost tracker is a tiny pure utility: it accepts an estimate of
 * input/output tokens for an LLM call, returns the dollar cost, and
 * refuses to allow calls that would exceed the configured cap.
 *
 * Why a dedicated module:
 *  - Tests can drive the supervisor with deterministic cost accumulators.
 *  - The supervisor can pre-check whether the next LLM call would exceed
 *    the cap and bail out gracefully with a `costLimitReached` flag.
 *  - The session-store can later compute "what was the actual cost?"
 *    by summing the same rates against the message log.
 *
 * Pricing model: per-1k-token rates for Gemini 2.5 Flash (default) and
 * Gemini 2.5 Pro (escalation). These are list prices from
 * https://ai.google.dev/pricing as of 2025-Q3; we round up to the next
 * 0.000001 USD so the cost field is always > 0 once any work has run.
 */
import {
  DEFAULT_COST_CAP_USD,
  GEMINI_FLASH_RATES,
  GEMINI_PRO_RATES,
  type SubAgentId,
} from "./types";

export type ModelKind = "flash" | "pro";

export interface CostEstimate {
  inputTokens: number;
  outputTokens: number;
  model: ModelKind;
}

export interface CostBreakdown {
  inputUsd: number;
  outputUsd: number;
  totalUsd: number;
  model: ModelKind;
}

/**
 * Compute the dollar cost of a single LLM call.
 * Returns a structured breakdown so callers can log input vs output
 * separately if they need to.
 */
export function estimateCost(estimate: CostEstimate): CostBreakdown {
  const rates = estimate.model === "pro" ? GEMINI_PRO_RATES : GEMINI_FLASH_RATES;
  const inputUsd = (estimate.inputTokens / 1000) * rates.inputPer1k;
  const outputUsd = (estimate.outputTokens / 1000) * rates.outputPer1k;
  return {
    inputUsd: round6(inputUsd),
    outputUsd: round6(outputUsd),
    totalUsd: round6(inputUsd + outputUsd),
    model: estimate.model,
  };
}

function round6(n: number): number {
  return Math.round(n * 1_000_000) / 1_000_000;
}

// =====================================================================
// CostTracker — stateful, per-session
// =====================================================================

export interface CostTrackerState {
  costUsd: number;
  tokenCountIn: number;
  tokenCountOut: number;
  capUsd: number;
  limitReached: boolean;
  perAgent: Record<SubAgentId, number>;
}

/** Create a fresh cost tracker for a session. */
export function createCostTracker(capUsd: number = DEFAULT_COST_CAP_USD): CostTrackerState {
  return {
    costUsd: 0,
    tokenCountIn: 0,
    tokenCountOut: 0,
    capUsd,
    limitReached: false,
    perAgent: { matcher: 0, mentor: 0, researcher: 0, compliance: 0, onboarding: 0, navigator: 0, documents: 0 },
  };
}

/** Returns the remaining budget (never negative). */
export function remainingBudget(state: CostTrackerState): number {
  return Math.max(0, state.capUsd - state.costUsd);
}

/** Returns the fraction of the cap consumed (0..1). */
export function utilization(state: CostTrackerState): number {
  if (state.capUsd <= 0) return 1;
  return Math.min(1, state.costUsd / state.capUsd);
}

/** True when utilization >= the given threshold (default 0.8 = 80%). */
export function isApproachingLimit(state: CostTrackerState, threshold = 0.8): boolean {
  return utilization(state) >= threshold && !state.limitReached;
}

export class CostCapExceededError extends Error {
  public readonly code = "cost_cap_exceeded";
  public readonly capUsd: number;
  public readonly attemptedUsd: number;
  public readonly consumedUsd: number;
  constructor(capUsd: number, consumedUsd: number, attemptedUsd: number) {
    super(
      `Cost cap exceeded: would spend $${(consumedUsd + attemptedUsd).toFixed(6)} of $${capUsd.toFixed(6)} cap`,
    );
    this.name = "CostCapExceededError";
    this.capUsd = capUsd;
    this.attemptedUsd = attemptedUsd;
    this.consumedUsd = consumedUsd;
  }
}

/**
 * Record a cost line against the tracker.
 *
 * Throws `CostCapExceededError` if the resulting cost would exceed the cap.
 * On threshold breach (>= 80%) the tracker sets `limitReached` so the
 * supervisor can return a graceful "approaching limit" message to the user
 * instead of failing the next call.
 */
export function recordCost(
  state: CostTrackerState,
  agent: SubAgentId,
  estimate: CostEstimate,
): CostBreakdown {
  const breakdown = estimateCost(estimate);
  const prospective = round6(state.costUsd + breakdown.totalUsd);
  if (prospective > state.capUsd) {
    state.limitReached = true;
    throw new CostCapExceededError(state.capUsd, state.costUsd, breakdown.totalUsd);
  }
  state.costUsd = prospective;
  state.tokenCountIn += Math.max(0, Math.trunc(estimate.inputTokens));
  state.tokenCountOut += Math.max(0, Math.trunc(estimate.outputTokens));
  state.perAgent[agent] = round6((state.perAgent[agent] ?? 0) + breakdown.totalUsd);
  if (isApproachingLimit(state)) {
    state.limitReached = true;
  }
  return breakdown;
}

// =====================================================================
// Token estimation
// =====================================================================

/**
 * Crude token estimator: ~4 characters per token for English text.
 * Used when an LLM call returns no usage metadata.
 */
export function estimateTokensFromText(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

// Re-export the model rate constants for test access.
export { GEMINI_FLASH_RATES, GEMINI_PRO_RATES, DEFAULT_COST_CAP_USD } from "./types";
