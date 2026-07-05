/**
 * Intent router.
 *
 * Classifies a user message into one of the supported intents and
 * returns the initial `RoutingDecision`. The router is deterministic
 * enough to be unit-tested without an LLM, and gracefully degrades to
 * a keyword-based fallback when no LLM is available.
 *
 * Intents:
 *   - find_opportunities  : user wants to discover study/work/scholarship programs
 *   - track_application   : user wants to update / inspect their applications
 *   - ask_advice          : user wants career/mentor guidance
 *   - research_topic      : user wants a deep-dive on a country/university/program
 *   - compliance_question : user asks about privacy / data / policies
 *   - greeting            : short hi/hello/thanks
 *   - fallback            : anything else; routes to mentor by default
 *
 * Sub-agent mapping:
 *   - find_opportunities   -> researcher
 *   - track_application    -> matcher
 *   - ask_advice           -> mentor
 *   - research_topic       -> researcher
 *   - compliance_question  -> compliance
 *   - greeting             -> mentor
 *   - fallback             -> mentor
 */
import type { Intent, RoutingDecision, SubAgentId } from "./types";

/**
 * Map an intent to the sub-agent that should handle it. Encapsulated
 * here so the mapping is one place; the supervisor doesn't need to know.
 */
export function agentForIntent(intent: Intent): SubAgentId {
  switch (intent) {
    case "find_opportunities":
    case "research_topic":
      return "researcher";
    case "track_application":
      return "matcher";
    case "ask_advice":
    case "greeting":
    case "fallback":
      return "mentor";
    case "compliance_question":
      return "compliance";
    default:
      return "mentor";
  }
}

/**
 * Keyword-based fallback classifier. Used in tests and as a safety
 * net when the LLM call fails. Order matters: more specific patterns
 * are checked first. Each pattern set returns the first match.
 */
export function classifyByKeywords(message: string): Intent {
  const m = message.toLowerCase().trim();
  if (!m) return "greeting";

  // 1) Compliance / privacy / data rights (most specific).
  if (
    /\b(privacy|gdpr|dpdpa|delete my data|data protection|policy|terms of service|consent|grievance|opt[- ]?out|right to erasure|correct my data|data export|nominee)\b/.test(
      m,
    )
  ) {
    return "compliance_question";
  }

  // 2) Application tracking — only the student's own applications.
  //    "I got an offer from X" / "received an offer" / "got rejected" —
  //    NOT "universities offer ..." (which is a discovery query).
  //    Require the phrase to look like a status update: "my application"
  //    followed by a status-y word, or a complete status announcement.
  if (
    /\b(application status|track application|interview (scheduled|was|is)|got an offer|got rejected|got an interview|received an offer|withdraw my application|i was rejected)\b/.test(
      m,
    )
  ) {
    return "track_application";
  }
  // "my applications" / "my application" + a status verb (in either order)
  if (
    /\bmy applications?\b.*\b(status|update|withdraw|rejected|offer|interview)\b/.test(m) ||
    /\b(status|update|withdraw|rejected|offer|interview)\b.*\bmy applications?\b/.test(m)
  ) {
    return "track_application";
  }

  // 3) Advice / mentor — checked BEFORE find_opportunities so that
  //    "should I do MS in US or work in India?" is routed to mentor,
  //    not researcher.
  if (
    /\b(advice|advise|should i|career|help me|guide me|how do i|how can i|steps|roadmap|plan)\b/.test(
      m,
    )
  ) {
    return "ask_advice";
  }

  // 3) Opportunity discovery — verb + opportunity-ish noun.
  if (
    /\b(find|search|show|list|looking for|recommend|suggest|browse|discover|see)\b.*\b(opportunities?|programs?|scholarships?|universit(y|ies)|colleges?|courses?|majors?|internships?|jobs?|roles?|ms|mba|phd|bachelor|master|undergrad|degree)\b/.test(
      m,
    )
  ) {
    return "find_opportunities";
  }
  // Inverse pattern: "<noun> in / for / with ...". Be careful to not
  // catch application tracking queries above.
  if (
    /\b(opportunities?|universit(y|ies)|scholarships?|programs?|colleges?|courses?|ms|mba|phd)\b.*\b(in|for|with|under|that|which)\b/.test(
      m,
    )
  ) {
    return "find_opportunities";
  }
  // "Which / What ... opportunities / universities / scholarships"
  if (
    /^(which|what|where|when)\b.*\b(opportunities?|universit(y|ies)|scholarships?|programs?|colleges?|courses?)\b/.test(
      m,
    )
  ) {
    return "find_opportunities";
  }
  // "MS / MBA / PhD" budget queries are clearly opportunity discovery.
  if (/\b(ms|mba|phd|bachelor|undergrad|graduate)\b.*\b(lpa|budget|cost|tuition|fee)\b/.test(m)) {
    return "find_opportunities";
  }

  // 5) Research topic — "tell me about X" / "what is the visa process".
  if (
    /\b(tell me about|what is|what's|overview|guide|explain|describe|how is|how's)\b.*\b(country|university|city|program|visa|process|degree|career|studying|life)\b/.test(
      m,
    )
  ) {
    return "research_topic";
  }

  // 6) Greeting
  if (m.length <= 32 && /^(hi|hello|hey|thanks|thank you|good (morning|afternoon|evening)|namaste)\b/.test(m)) {
    return "greeting";
  }

  return "fallback";
}

/** Compose a routing decision from an intent + a rationale. */
export function makeRoutingDecision(intent: Intent, rationale: string): RoutingDecision {
  return {
    intent,
    subAgent: agentForIntent(intent),
    rationale,
    decidedAt: new Date().toISOString(),
  };
}

/**
 * The full router. In production, a small LLM call (the cheapest model
 * with low temperature) is used to get a high-quality classification;
 * the keyword classifier is the fallback.
 *
 * For testing / unit-coverage the LLM call is skipped and we go straight
 * to the keyword classifier. Callers can override the classifier by
 * passing `classify` explicitly.
 */
export interface RouterDeps {
  classify?: (message: string) => Promise<{ intent: Intent; rationale: string }>;
  now?: () => Date;
}

export async function route(
  message: string,
  deps: RouterDeps = {},
): Promise<RoutingDecision> {
  const now = deps.now ? deps.now() : new Date();
  let intent: Intent;
  let rationale: string;
  if (deps.classify) {
    const r = await deps.classify(message);
    intent = r.intent;
    rationale = r.rationale;
  } else {
    intent = classifyByKeywords(message);
    rationale = `keyword-classifier: ${intent}`;
  }
  return {
    intent,
    subAgent: agentForIntent(intent),
    rationale,
    decidedAt: now.toISOString(),
  };
}

// =====================================================================
// Intent-test fixtures (WP-10 deliverable: 5 intent-test queries)
// =====================================================================

export const INTENT_TEST_QUERIES: ReadonlyArray<{ message: string; expectedIntent: Intent; expectedSubAgent: SubAgentId }> = [
  {
    message: "Which US universities offer data science MS for 12 LPA budget?",
    expectedIntent: "find_opportunities",
    expectedSubAgent: "researcher",
  },
  {
    message: "Update my application status to withdrawn",
    expectedIntent: "track_application",
    expectedSubAgent: "matcher",
  },
  {
    message: "Should I do MS in US or MBA in UK? I'm confused about my profile",
    expectedIntent: "ask_advice",
    expectedSubAgent: "mentor",
  },
  {
    message: "Tell me about studying in Germany, what are the visa requirements?",
    expectedIntent: "research_topic",
    expectedSubAgent: "researcher",
  },
  {
    message: "How do I withdraw my consent for marketing emails?",
    expectedIntent: "compliance_question",
    expectedSubAgent: "compliance",
  },
];
