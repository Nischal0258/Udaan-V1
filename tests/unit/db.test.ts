import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mock @supabase/supabase-js to test the wrapper logic without a real Supabase project.
const mockCreateClient = vi.fn();
vi.mock("@supabase/supabase-js", () => ({
  createClient: (...args: unknown[]) => {
    mockCreateClient(...args);
    return { mocked: true };
  },
}));

describe("Supabase client wrappers", () => {
  beforeEach(() => {
    mockCreateClient.mockClear();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://test.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
  });

  afterEach(() => {
    vi.resetModules();
  });

  describe("getBrowserClient", () => {
    it("returns a Supabase client instance", async () => {
      const { getBrowserClient } = await import("@/lib/db");
      const client = getBrowserClient();
      expect(client).toBeDefined();
      expect(mockCreateClient).toHaveBeenCalledWith("https://test.supabase.co", "test-anon-key");
    });

    it("throws if NEXT_PUBLIC_SUPABASE_URL is missing", async () => {
      vi.resetModules();
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      const mod = await import("@/lib/db");
      expect(() => mod.getBrowserClient()).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
    });

    it("throws if NEXT_PUBLIC_SUPABASE_ANON_KEY is missing", async () => {
      vi.resetModules();
      delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      const mod = await import("@/lib/db");
      expect(() => mod.getBrowserClient()).toThrow(/NEXT_PUBLIC_SUPABASE_ANON_KEY/);
    });
  });

  describe("getServiceClient", () => {
    it("returns a Supabase client instance with anon-style auth disabled", async () => {
      const { getServiceClient } = await import("@/lib/db");
      const client = getServiceClient();
      expect(client).toBeDefined();
      expect(mockCreateClient).toHaveBeenCalledWith(
        "https://test.supabase.co",
        "test-service-key",
        expect.objectContaining({
          auth: expect.objectContaining({ persistSession: false }),
        }),
      );
    });

    it("throws if SUPABASE_SERVICE_ROLE_KEY is missing", async () => {
      vi.resetModules();
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      const mod = await import("@/lib/db");
      expect(() => mod.getServiceClient()).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
    });
  });
});
