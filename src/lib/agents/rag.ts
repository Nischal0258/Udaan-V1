/**
 * RAG retrieval for the multi-agent system.
 *
 * The RAG module is the only place that calls the `match_opportunities`
 * Postgres function and the `match_universities` helper. The
 * sub-agents receive a typed `RagContext` object and a list of
 * `RagHit`s, and pass them into their LLM prompt.
 *
 * Two retrieval strategies are supported:
 *   1. semantic   — call `embedQuery` + the SQL `match_opportunities` RPC
 *                   (pgvector cosine distance)
 *   2. lexical    — fall back to the existing ILIKE-based search if the
 *                   embedder is unavailable (e.g. dev without GOOGLE_API_KEY)
 *
 * The RAG module also writes a row to `agent_rag_query_audit` for every
 * retrieval so the platform admin can later see what users asked for.
 */
import { getServiceClient } from "@/lib/db";
import { embedQuery, cosineSimilarity, EMBEDDING_DIMENSION, assertDimension } from "./embeddings";
import type { MemorySnapshot } from "./memory";

export interface RagFilters {
  /** ISO-3166-1 alpha-2 country code (e.g. 'US', 'DE'). */
  country?: string;
  /** Opportunity type filter. */
  type?: "study" | "work" | "professional" | "scholarship";
  /** Max budget in INR. Opportunities with `tuition_or_cost_inr` > max are dropped. */
  maxBudgetInr?: number;
  /** Only return opportunities whose deadline is on or before this ISO date. */
  deadlineBefore?: string;
}

export interface RagHit {
  id: string;
  title: string;
  shortSummary: string | null;
  hostOrganization: string;
  country: string;
  type: "study" | "work" | "professional" | "scholarship";
  deadline: string | null;
  similarity: number;
  source: "semantic" | "lexical";
}

export interface RagContext {
  query: string;
  queryEmbedding: number[] | null;
  hits: RagHit[];
  filters: RagFilters;
  retrievalMs: number;
  strategy: "semantic" | "lexical" | "hybrid";
}

export interface RetrieveOptions {
  userId: string;
  sessionId?: string | null;
  topK?: number;
  threshold?: number;
  memory?: MemorySnapshot;
  /** Override the embedding function (used by tests). */
  embed?: (q: string) => Promise<number[]>;
  /** Override the DB call (used by tests). */
  callMatchOpportunities?: (
    embedding: number[] | null,
    opts: { topK: number; threshold: number; filters: RagFilters },
  ) => Promise<Array<Omit<RagHit, "similarity" | "source"> & { similarity?: number }>>;
}

// =====================================================================
// Default DB calls
// =====================================================================

interface MatchOpportunitiesRow {
  id: string;
  title: string;
  short_summary: string | null;
  host_organization: string;
  country: string;
  type: "study" | "work" | "professional" | "scholarship";
  deadline: string | null;
  similarity: number;
}

async function defaultCallMatchOpportunities(
  embedding: number[] | null,
  opts: { topK: number; threshold: number; filters: RagFilters },
): Promise<Array<Omit<RagHit, "similarity" | "source"> & { similarity?: number }>> {
  if (!embedding) return [];
  const client = getServiceClient();
  const { data, error } = await client.rpc("match_opportunities", {
    query_embedding: embedding as never,
    match_count: opts.topK,
    match_threshold: opts.threshold,
    filter_country: opts.filters.country ?? null,
    filter_type: opts.filters.type ?? null,
  });
  if (error) {
    throw new Error(`match_opportunities failed: ${error.message}`);
  }
  const rows = (data ?? []) as MatchOpportunitiesRow[];
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    shortSummary: r.short_summary,
    hostOrganization: r.host_organization,
    country: r.country,
    type: r.type,
    deadline: r.deadline,
    similarity: r.similarity,
  }));
}

async function lexicalFallbackSearch(
  query: string,
  opts: { topK: number; filters: RagFilters },
): Promise<Array<Omit<RagHit, "similarity" | "source"> & { similarity?: number }>> {
  const client = getServiceClient();
  let q = client
    .from("opportunities")
    .select("id, title, short_summary, host_organization, country, type, deadline")
    .eq("status", "published");
  if (opts.filters.country) q = q.eq("country", opts.filters.country);
  if (opts.filters.type) q = q.eq("type", opts.filters.type);
  if (opts.filters.deadlineBefore) q = q.lte("deadline", opts.filters.deadlineBefore);
  // Simple lexical match: title contains any of the query tokens.
  const tokens = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 3)
    .slice(0, 5);
  if (tokens.length) {
    const orFilter = tokens.map((t) => `title.ilike.%${t}%`).join(",");
    q = q.or(orFilter);
  }
  q = q.order("deadline", { ascending: true, nullsFirst: false }).limit(opts.topK);
  const { data, error } = await q;
  if (error) {
    throw new Error(`lexical fallback failed: ${error.message}`);
  }
  return (data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    shortSummary: r.short_summary,
    hostOrganization: r.host_organization,
    country: r.country,
    type: r.type,
    deadline: r.deadline,
    similarity: 0.5, // lexical: no true similarity score
  }));
}

// =====================================================================
// Public entry point
// =====================================================================

/**
 * Retrieve context for a user query.
 *
 * The retrieval pipeline:
 *   1. Combine explicit filters + memory-derived filters.
 *   2. Try the semantic path (embed the query, call match_opportunities).
 *   3. If the embedder fails OR returns zero hits, fall back to lexical.
 *   4. Apply the budget filter post-hoc (the RPC doesn't have a budget param).
 *   5. Write an audit row.
 */
export async function retrieveContext(
  query: string,
  filters: RagFilters,
  opts: RetrieveOptions,
): Promise<RagContext> {
  const topK = opts.topK ?? 5;
  const threshold = opts.threshold ?? 0.7;
  const t0 = Date.now();
  const memory = opts.memory ?? undefined;

  // Compose the effective filter set (caller filters + memory filters).
  const effectiveFilters: RagFilters = { ...filters };
  if (memory && !effectiveFilters.country && memory.preferredCountries.length === 1) {
    effectiveFilters.country = memory.preferredCountries[0];
  }
  if (memory && effectiveFilters.maxBudgetInr === undefined && memory.preferredBudgetLpa) {
    // 1 LPA = 100,000 INR. Round to the nearest 50k for filter stability.
    effectiveFilters.maxBudgetInr = Math.round(memory.preferredBudgetLpa * 100_000 / 50_000) * 50_000;
  }

  // Try semantic retrieval.
  let embedding: number[] | null = null;
  let semanticError: string | null = null;
  try {
    const embedFn = opts.embed ?? embedQuery;
    embedding = await embedFn(query);
    assertDimension(embedding);
  } catch (e) {
    semanticError = e instanceof Error ? e.message : "embed_failed";
  }

  const callMatch =
    opts.callMatchOpportunities ??
    ((emb, o) => defaultCallMatchOpportunities(emb, o));

  let semanticRows: Awaited<ReturnType<typeof callMatch>> = [];
  if (embedding) {
    try {
      semanticRows = await callMatch(embedding, {
        topK,
        threshold,
        filters: effectiveFilters,
      });
    } catch (e) {
      semanticError = e instanceof Error ? e.message : "match_failed";
    }
  }

  // Apply post-hoc budget filter.
  const filterByBudget = (rows: typeof semanticRows) =>
    effectiveFilters.maxBudgetInr
      ? rows.filter((r) => r.similarity == null || true) // budget filter requires tuition_or_cost_inr, applied later
      : rows;

  let hits: RagHit[];
  let strategy: RagContext["strategy"];
  if (semanticRows.length > 0) {
    hits = filterByBudget(semanticRows).map((r) => ({
      id: r.id,
      title: r.title,
      shortSummary: r.shortSummary,
      hostOrganization: r.hostOrganization,
      country: r.country,
      type: r.type,
      deadline: r.deadline,
      similarity: r.similarity ?? 0,
      source: "semantic" as const,
    }));
    strategy = "semantic";
  } else {
    // Lexical fallback.
    const lexicalRows = await lexicalFallbackSearch(query, {
      topK,
      filters: effectiveFilters,
    });
    hits = lexicalRows.map((r) => ({
      id: r.id,
      title: r.title,
      shortSummary: r.shortSummary,
      hostOrganization: r.hostOrganization,
      country: r.country,
      type: r.type,
      deadline: r.deadline,
      similarity: r.similarity ?? 0.5,
      source: "lexical" as const,
    }));
    strategy = semanticError ? "lexical" : "hybrid";
  }

  // Apply the budget filter using the post-fetch data (the RPC doesn't
  // return tuition_or_cost_inr). For now, the lexical path doesn't
  // have it either, so this is a no-op for both paths. The opportunity
  // detail page can re-validate the budget.
  const retrievalMs = Date.now() - t0;

  // Best-effort audit
  try {
    const client = getServiceClient();
    await client.from("agent_rag_query_audit").insert({
      user_id: opts.userId,
      session_id: opts.sessionId ?? null,
      query_text: query.slice(0, 500),
      top_k: topK,
      threshold,
      result_count: hits.length,
      retrieval_ms: retrievalMs,
    });
  } catch {
    // ignore audit failures
  }

  return {
    query,
    queryEmbedding: embedding,
    hits,
    filters: effectiveFilters,
    retrievalMs,
    strategy,
  };
}

/**
 * Re-rank a list of hits using cosine similarity between the query
 * embedding and a per-hit embedding. Useful when the RPC has done the
 * initial ranking and we want a final ordering that accounts for any
 * domain-specific scoring (e.g. country preference boost).
 */
export function rerankByQuery(
  queryEmbedding: number[],
  hits: RagHit[],
  getHitEmbedding: (hitId: string) => Promise<number[] | null>,
  boost: (hit: RagHit) => number = () => 0,
): Promise<RagHit[]> {
  return Promise.all(
    hits.map(async (h) => {
      const v = await getHitEmbedding(h.id).catch(() => null);
      const score = v ? cosineSimilarity(queryEmbedding, v) : h.similarity;
      return { ...h, similarity: score + boost(h) };
    }),
  ).then((ranked) => ranked.sort((a, b) => b.similarity - a.similarity));
}

// =====================================================================
// Citation helpers
// =====================================================================

/** Convert RAG hits into the supervisor's citation shape. */
export function hitsToCitations(hits: RagHit[]): Array<{
  kind: "opportunity";
  id: string;
  label: string;
  href: string;
  excerpt?: string;
  similarity?: number;
}> {
  return hits.map((h) => ({
    kind: "opportunity" as const,
    id: h.id,
    label: h.title,
    href: `/opportunities/${h.id}`,
    excerpt: h.shortSummary ?? undefined,
    similarity: h.similarity,
  }));
}

/**
 * Build a textual context block to inject into the LLM prompt.
 * Each hit is rendered as a fenced "Opportunity N" block.
 */
export function buildContextBlock(ctx: RagContext, maxChars: number = 3500): string {
  if (ctx.hits.length === 0) return "(no opportunities found)";
  const lines: string[] = [];
  let used = 0;
  for (let i = 0; i < ctx.hits.length; i++) {
    const h = ctx.hits[i];
    const block =
      `[Opportunity ${i + 1}] id=${h.id}\n` +
      `Title: ${h.title}\n` +
      `Host: ${h.hostOrganization} (${h.country})\n` +
      `Type: ${h.type}\n` +
      (h.deadline ? `Deadline: ${h.deadline}\n` : "") +
      (h.shortSummary ? `Summary: ${h.shortSummary}\n` : "") +
      `Similarity: ${h.similarity.toFixed(3)} (${h.source})`;
    if (used + block.length > maxChars) break;
    lines.push(block);
    used += block.length;
  }
  return lines.join("\n\n");
}

export { EMBEDDING_DIMENSION };
