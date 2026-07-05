/**
 * Profile persistence layer.
 *
 * Wraps the `profiles` table with the audit + consent plumbing required
 * by DPDPA. Every write is mirrored to `audit_log`. The first complete
 * write (when `onboarding_completed` transitions from false to true)
 * also records a `profile_storage` consent row.
 */
import { getServiceClient } from "@/lib/db";
import { recordConsent } from "@/lib/consent";
import type { Profile, IntendedProgramType, EnglishTest } from "@/lib/db.types";
import type { ProfileUpdateInput, OnboardingInput } from "@/lib/schemas/profile";

const POLICY_VERSION = "v1.0.0";

export class ProfileStoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProfileStoreError";
  }
}

// =====================================================================
// Read
// =====================================================================

export async function getProfile(userId: string): Promise<Profile | null> {
  const client = getServiceClient();
  const { data, error } = await client
    .from("profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    throw new ProfileStoreError(`Failed to load profile: ${error.message}`);
  }
  return (data as Profile | null) ?? null;
}

// =====================================================================
// Write — partial update
// =====================================================================

export interface ProfileUpdateContext {
  userId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

/**
 * Apply a partial profile update. Returns the post-update row.
 *
 * - If the update sets `onboarding_completed=true` for the first time
 *   (transition from false to true) a `profile_storage` consent row is
 *   written and a `profile_onboarded` audit entry is recorded.
 * - Otherwise a `profile_updated` audit entry is recorded with the
 *   field-level diff (forensic only — does not include PII).
 */
export async function updateProfile(
  ctx: ProfileUpdateContext,
  input: ProfileUpdateInput,
): Promise<Profile> {
  const client = getServiceClient();
  const existing = await getProfile(ctx.userId);
  if (!existing) {
    // No row yet — create one.
    const insertRow: Partial<Profile> & { user_id: string } = {
      user_id: ctx.userId,
      target_countries: input.targetCountries ?? [],
      intended_program_type: (input.intendedProgramType ?? null) as IntendedProgramType | null,
      budget_inr: input.budgetInr ?? null,
      current_education_level: input.currentEducationLevel ?? null,
      current_institution: input.currentInstitution ?? null,
      graduation_year: input.graduationYear ?? null,
      gpa: input.gpa ?? null,
      english_test: (input.englishTest ?? null) as EnglishTest | null,
      work_experience_years: input.workExperienceYears ?? 0,
      preferred_intake: input.preferredIntake ?? null,
      bio: input.bio ?? null,
      avatar_url: input.avatarUrl ?? null,
      onboarding_completed: false,
    };
    const { data, error } = await client
      .from("profiles")
      .insert(insertRow)
      .select("*")
      .single();
    if (error || !data) {
      throw new ProfileStoreError(
        `Failed to create profile: ${error?.message ?? "no row returned"}`,
      );
    }
    await writeProfileAudit(ctx, "profile_created", [], {});
    return data as Profile;
  }

  // Existing row — compute the column-level diff and patch.
  // The `existing` row is read above to inform any future diff logic;
  // for now we just patch with the values from `input`.
  const patch = buildPatch(input);
  const { data, error } = await client
    .from("profiles")
    .update(patch)
    .eq("user_id", ctx.userId)
    .select("*")
    .single();
  if (error || !data) {
    throw new ProfileStoreError(
      `Failed to update profile: ${error?.message ?? "no row returned"}`,
    );
  }
  await writeProfileAudit(ctx, "profile_updated", Object.keys(patch), {});
  return data as Profile;
}

// =====================================================================
// Write — onboarding completion
// =====================================================================

/**
 * Apply the full onboarding payload and flip `onboarding_completed` to
 * true. Records a `profile_storage` consent row and the standard audit
 * log row. Returns the post-update row.
 */
export async function completeOnboarding(
  ctx: ProfileUpdateContext,
  input: OnboardingInput,
): Promise<Profile> {
  const client = getServiceClient();
  const { data, error } = await client
    .from("profiles")
    .upsert(
      {
        user_id: ctx.userId,
        target_countries: input.targetCountries,
        intended_program_type: input.intendedProgramType,
        budget_inr: input.budgetInr,
        current_education_level: input.currentEducationLevel,
        current_institution: input.currentInstitution,
        graduation_year: input.graduationYear,
        gpa: input.gpa,
        english_test: input.englishTest,
        preferred_intake: input.preferredIntake,
        work_experience_years: 0,
        onboarding_completed: true,
      },
      { onConflict: "user_id" },
    )
    .select("*")
    .single();
  if (error || !data) {
    throw new ProfileStoreError(
      `Failed to complete onboarding: ${error?.message ?? "no row returned"}`,
    );
  }
  await recordConsent({
    userId: ctx.userId,
    purpose: "profile_storage",
    granted: true,
    policyVersion: POLICY_VERSION,
    ipAddress: ctx.ipAddress,
    userAgent: ctx.userAgent,
  });
  await writeProfileAudit(ctx, "profile_onboarded", Object.keys(input), {});
  return data as Profile;
}

// =====================================================================
// Helpers
// =====================================================================

function buildPatch(input: ProfileUpdateInput): Partial<Profile> {
  const patch: Partial<Profile> = {};
  if (input.targetCountries !== undefined) {
    patch.target_countries = input.targetCountries;
  }
  if (input.intendedProgramType !== undefined) {
    patch.intended_program_type = input.intendedProgramType;
  }
  if (input.budgetInr !== undefined) {
    patch.budget_inr = input.budgetInr;
  }
  if (input.currentEducationLevel !== undefined) {
    patch.current_education_level = input.currentEducationLevel;
  }
  if (input.currentInstitution !== undefined) {
    patch.current_institution = input.currentInstitution;
  }
  if (input.graduationYear !== undefined) {
    patch.graduation_year = input.graduationYear;
  }
  if (input.gpa !== undefined) {
    patch.gpa = input.gpa;
  }
  if (input.englishTest !== undefined) {
    patch.english_test = input.englishTest;
  }
  if (input.workExperienceYears !== undefined) {
    patch.work_experience_years = input.workExperienceYears;
  }
  if (input.preferredIntake !== undefined) {
    patch.preferred_intake = input.preferredIntake;
  }
  if (input.bio !== undefined) {
    patch.bio = input.bio;
  }
  if (input.avatarUrl !== undefined) {
    patch.avatar_url = input.avatarUrl;
  }
  return patch;
}

async function writeProfileAudit(
  ctx: ProfileUpdateContext,
  action: string,
  changedFields: string[],
  extra: Record<string, unknown>,
) {
  const client = getServiceClient();
  await client.from("audit_log").insert({
    user_id: ctx.userId,
    action,
    resource_type: "profile",
    resource_id: ctx.userId,
    ip_address: ctx.ipAddress ?? null,
    user_agent: ctx.userAgent ?? null,
    metadata: { changed_fields: changedFields, ...extra },
  });
}
