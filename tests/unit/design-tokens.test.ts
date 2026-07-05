/**
 * Unit tests for src/lib/design-tokens.ts.
 *
 * These tests pin the public token surface so that an accidental rename or
 * removal is caught by CI. The CSS values themselves are not asserted here;
 * that agreement is checked visually in the design-tokens cross-check
 * (see RESPONSIVE_TARGETS for the four required viewport widths).
 */
import { describe, it, expect } from "vitest";
import {
  BRAND,
  SPACING,
  RADII,
  SHADOWS,
  BREAKPOINTS,
  RESPONSIVE_TARGETS,
  SEMANTIC_LIGHT,
  SEMANTIC_DARK,
  TYPOGRAPHY,
} from "@/lib/design-tokens";

describe("design tokens", () => {
  describe("BRAND palette", () => {
    it("has the expected 11-step brand scale", () => {
      expect(Object.keys(BRAND)).toEqual([
        "50",
        "100",
        "200",
        "300",
        "400",
        "500",
        "600",
        "700",
        "800",
        "900",
        "950",
      ]);
    });
    it("uses #RRGGBB hex values", () => {
      for (const value of Object.values(BRAND)) {
        expect(value).toMatch(/^#[0-9a-f]{6}$/i);
      }
    });
  });

  describe("SEMANTIC_LIGHT and SEMANTIC_DARK", () => {
    it("share the same keys", () => {
      expect(Object.keys(SEMANTIC_LIGHT).sort()).toEqual(Object.keys(SEMANTIC_DARK).sort());
    });
    it("use the documented keys", () => {
      const expectedKeys = [
        "background",
        "foreground",
        "muted",
        "mutedForeground",
        "border",
        "accent",
        "accentForeground",
        "danger",
        "success",
        "warning",
      ];
      expect(Object.keys(SEMANTIC_LIGHT).sort()).toEqual(expectedKeys.sort());
    });
  });

  describe("SPACING", () => {
    it("is monotonically non-decreasing in px", () => {
      const values = Object.values(SPACING).map((v) => parseFloat(v));
      for (let i = 1; i < values.length; i++) {
        expect(values[i]).toBeGreaterThanOrEqual(values[i - 1]);
      }
    });
  });

  describe("RADII", () => {
    it("includes a `full` (pill) option", () => {
      expect(RADII.full).toBe("9999px");
    });
  });

  describe("SHADOWS", () => {
    it("all values are non-empty strings", () => {
      for (const v of Object.values(SHADOWS)) {
        expect(typeof v).toBe("string");
        expect(v.length).toBeGreaterThan(0);
      }
    });
  });

  describe("BREAKPOINTS", () => {
    it("uses Tailwind default names", () => {
      expect(Object.keys(BREAKPOINTS)).toEqual(["sm", "md", "lg", "xl", "2xl"]);
    });
  });

  describe("RESPONSIVE_TARGETS (V1 checklist pin)", () => {
    it("contains the four required viewport widths in order", () => {
      expect(Object.values(RESPONSIVE_TARGETS)).toEqual([360, 768, 1024, 1440]);
    });
  });

  describe("TYPOGRAPHY", () => {
    it("has a display entry that uses text-5xl", () => {
      expect(TYPOGRAPHY.display).toContain("text-5xl");
    });
  });
});
