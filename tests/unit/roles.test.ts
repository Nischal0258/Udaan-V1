/**
 * Unit tests for src/lib/roles.ts.
 */
import { describe, it, expect } from "vitest";
import { isRole, assertRole, canActOn, defaultRoleForSignup, ALL_ROLES } from "@/lib/roles";

describe("roles", () => {
  it("isRole returns true for valid roles", () => {
    expect(isRole("student")).toBe(true);
    expect(isRole("university_admin")).toBe(true);
    expect(isRole("platform_admin")).toBe(true);
  });

  it("isRole returns false for unknown values", () => {
    expect(isRole("admin")).toBe(false);
    expect(isRole(null)).toBe(false);
    expect(isRole(undefined)).toBe(false);
    expect(isRole(42)).toBe(false);
    expect(isRole({})).toBe(false);
  });

  it("assertRole returns the value if valid", () => {
    expect(assertRole("student")).toBe("student");
    expect(assertRole("platform_admin")).toBe("platform_admin");
  });

  it("assertRole throws on invalid value", () => {
    expect(() => assertRole("superadmin")).toThrow(/Invalid role/);
    expect(() => assertRole(null)).toThrow(/Invalid role/);
  });

  it("canActOn: platform_admin can act on anyone", () => {
    expect(canActOn("platform_admin", "student")).toBe(true);
    expect(canActOn("platform_admin", "university_admin")).toBe(true);
    expect(canActOn("platform_admin", "platform_admin")).toBe(true);
  });

  it("canActOn: non-admins can only act on themselves", () => {
    expect(canActOn("student", "student")).toBe(true);
    expect(canActOn("student", "university_admin")).toBe(false);
    expect(canActOn("university_admin", "university_admin")).toBe(true);
    expect(canActOn("university_admin", "platform_admin")).toBe(false);
  });

  it("defaultRoleForSignup returns 'student'", () => {
    expect(defaultRoleForSignup()).toBe("student");
  });

  it("ALL_ROLES contains the three documented roles in order", () => {
    expect(ALL_ROLES).toEqual(["student", "university_admin", "platform_admin"]);
  });
});
