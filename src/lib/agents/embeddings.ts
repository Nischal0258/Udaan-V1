/**
 * Embedding utilities for the multi-agent RAG pipeline.
 *
 * Wraps the project's existing `embedText` helper and adds a thin layer
 * of agent-specific concerns:
 *   - normalization (L2) for cosine-distance-friendly comparisons
 *   - cosine similarity computation in pure JS for ranking
 *   - zero-vector handling (the embedder can return an empty array on
 *     failure; we propagate that as a clear error)
 *   - dimension assertion (we expect 768 — matches the
 *     `extensions.vector(768)` column on `opportunities.embedding`)
 *
 * No direct calls into the database — callers pass the result of
 * `embedQuery` to the RAG module.
 */
import { embedText } from "@/lib/llm";

/** Required embedding dimension. Matches the `vector(768)` column. */
export const EMBEDDING_DIMENSION = 768;

/** Cosine similarity between two equal-length vectors. Returns 0 for zero-vectors. */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error(
      `cosineSimilarity: dimension mismatch (${a.length} vs ${b.length})`,
    );
  }
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  if (denom === 0) return 0;
  return dot / denom;
}

/** L2-normalize a vector in place (returns the same array). */
export function l2Normalize(v: number[]): number[] {
  let s = 0;
  for (const x of v) s += x * x;
  const n = Math.sqrt(s);
  if (n === 0) return v;
  for (let i = 0; i < v.length; i++) v[i] = v[i] / n;
  return v;
}

/**
 * Embed a user query. Returns the L2-normalized vector.
 * Throws if the underlying embedder returns a zero-vector (model unavailable).
 */
export async function embedQuery(query: string): Promise<number[]> {
  if (!query || !query.trim()) {
    throw new Error("embedQuery: query is empty");
  }
  const v = await embedText(query);
  if (!v || v.length === 0) {
    throw new Error("embedQuery: embedder returned an empty vector");
  }
  if (v.length !== EMBEDDING_DIMENSION) {
    throw new Error(
      `embedQuery: expected ${EMBEDDING_DIMENSION}-dim vector, got ${v.length}`,
    );
  }
  return l2Normalize(v);
}

/** Assert that a vector has the expected dimension. */
export function assertDimension(v: number[]): void {
  if (v.length !== EMBEDDING_DIMENSION) {
    throw new Error(
      `assertDimension: expected ${EMBEDDING_DIMENSION}, got ${v.length}`,
    );
  }
}
