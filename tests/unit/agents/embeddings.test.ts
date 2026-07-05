/**
 * Unit tests for the embeddings helpers.
 *
 * These tests are pure (no network, no DB) and exercise the math
 * functions (cosineSimilarity, l2Normalize, assertDimension) and the
 * dimension guard.
 */
import { describe, it, expect } from "vitest";
import {
  cosineSimilarity,
  l2Normalize,
  assertDimension,
  EMBEDDING_DIMENSION,
} from "@/lib/agents/embeddings";

describe("embeddings / EMBEDDING_DIMENSION", () => {
  it("is 768 to match the pgvector column", () => {
    expect(EMBEDDING_DIMENSION).toBe(768);
  });
});

describe("embeddings / cosineSimilarity", () => {
  it("returns 1 for identical non-zero vectors", () => {
    const v = [1, 2, 3, 4];
    expect(cosineSimilarity(v, v)).toBeCloseTo(1.0, 6);
  });

  it("returns 0 for orthogonal vectors", () => {
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0.0, 6);
    expect(cosineSimilarity([1, 0, 0], [0, 1, 0])).toBeCloseTo(0.0, 6);
  });

  it("returns -1 for opposite vectors", () => {
    expect(cosineSimilarity([1, 0], [-1, 0])).toBeCloseTo(-1.0, 6);
  });

  it("returns 0 for zero vectors", () => {
    expect(cosineSimilarity([0, 0, 0], [0, 0, 0])).toBe(0);
  });

  it("throws on dimension mismatch", () => {
    expect(() => cosineSimilarity([1, 2], [1, 2, 3])).toThrow(/dimension mismatch/);
  });

  it("computes a known similarity correctly", () => {
    // v1 = (1, 0), v2 = (1, 1) => cosine = 1/sqrt(2) ~= 0.7071
    const s = cosineSimilarity([1, 0], [1, 1]);
    expect(s).toBeCloseTo(Math.SQRT1_2, 6);
  });
});

describe("embeddings / l2Normalize", () => {
  it("normalizes a vector in place to unit length", () => {
    const v = [3, 4];
    l2Normalize(v);
    const len = Math.sqrt(v[0] * v[0] + v[1] * v[1]);
    expect(len).toBeCloseTo(1.0, 6);
    expect(v[0]).toBeCloseTo(0.6, 6);
    expect(v[1]).toBeCloseTo(0.8, 6);
  });

  it("returns the zero vector unchanged for a zero input", () => {
    const v = [0, 0, 0];
    const out = l2Normalize(v);
    expect(out).toBe(v);
    expect(v[0]).toBe(0);
  });
});

describe("embeddings / assertDimension", () => {
  it("accepts a 768-dim vector", () => {
    expect(() => assertDimension(new Array(768).fill(0))).not.toThrow();
  });

  it("rejects a vector of the wrong size", () => {
    expect(() => assertDimension(new Array(512).fill(0))).toThrow(/expected 768/);
    expect(() => assertDimension(new Array(1024).fill(0))).toThrow(/expected 768/);
  });
});
