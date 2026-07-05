/**
 * Dashboard aggregation.
 *
 * The dashboard endpoint is a read-only view over the user's profile,
 * applications, and Digilocker documents. It returns a small typed
 * payload that the React client renders without further queries.
 *
 * Aggregations are intentionally simple and bounded — no joins across
 * more than three tables — to keep the response predictable and fast.
 */
import { getServiceClient } from "@/lib/db";
import { getProfile, ProfileStoreError } from "@/lib/profile-store";
import {
  listUserDigilockerDocuments,
  DigilockerStoreError,
} from "@/lib/digilocker-store";
import type { Application, ApplicationStatus, Profile } from "@/lib/db.types";
import type { DigilockerDocSummary } from "@/lib/schemas/digilocker";

export interface DashboardCounts {
  saved: number;
  applied: number;
  inReview: number;
  interview: number;
  offer: number;
  rejected: number;
  withdrawn: number;
}

export interface DashboardPayload {
  profile: Profile | null;
  onboardingCompleted: boolean;
  applications: {
    counts: DashboardCounts;
    recent: Array<{
      id: string;
      status: ApplicationStatus;
      opportunity: {
        id: string;
        title: string;
        hostOrganization: string;
        country: string;
        deadline: string | null;
        type: string;
      };
      updatedAt: string;
    }>;
  };
  documents: {
    linked: number;
    summary: DigilockerDocSummary[];
  };
  suggestions: string[];
}

export class DashboardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DashboardError";
  }
}

export async function getDashboard(userId: string): Promise<DashboardPayload> {
  const client = getServiceClient();

  // Run the four reads concurrently where possible. The Supabase JS
  // client does not share connections, so we just `Promise.all`.
  const [profile, applicationsRes, documents] = await Promise.all([
    getProfile(userId).catch((e: unknown) => {
      throw new DashboardError(
        e instanceof ProfileStoreError ? e.message : "Failed to load profile",
      );
    }),
    client
      .from("applications")
      .select(
        "id, status, updated_at, opportunity:opportunities(id, title, host_organization, country, deadline, type)",
      )
      .eq("student_id", userId)
      .order("updated_at", { ascending: false })
      .limit(10),
    listUserDigilockerDocuments(userId, { includeRevoked: false }).catch((e: unknown) => {
      throw new DashboardError(
        e instanceof DigilockerStoreError ? e.message : "Failed to load documents",
      );
    }),
  ]);

  if (applicationsRes.error) {
    throw new DashboardError(`Failed to load applications: ${applicationsRes.error.message}`);
  }
  // Supabase returns the joined `opportunity` as an object (or array if
  // the FK were multi-valued; ours is one-to-one). Cast through unknown
  // because the generated row type doesn't know about the embedded join.
  const applications = ((applicationsRes.data ?? []) as unknown as ApplicationWithOpportunity[]);

  const recent = applications.slice(0, 5).map((a) => {
    const opp = a.opportunity;
    return {
      id: a.id,
      status: a.status,
      opportunity: opp
        ? {
            id: opp.id,
            title: opp.title,
            hostOrganization: opp.host_organization,
            country: opp.country,
            deadline: opp.deadline,
            type: opp.type,
          }
        : {
            id: "",
            title: "(unknown)",
            hostOrganization: "",
            country: "",
            deadline: null,
            type: "other",
          },
      updatedAt: a.updated_at,
    };
  });

  return {
    profile,
    onboardingCompleted: profile?.onboarding_completed ?? false,
    applications: {
      counts: countByStatus(applications),
      recent,
    },
    documents: {
      linked: documents.length,
      summary: documents,
    },
    suggestions: buildSuggestions(profile, documents.length, applications.length),
  };
}

interface ApplicationWithOpportunity extends Application {
  opportunity: {
    id: string;
    title: string;
    host_organization: string;
    country: string;
    deadline: string | null;
    type: string;
  } | null;
}

function countByStatus(apps: ApplicationWithOpportunity[]): DashboardCounts {
  const counts: DashboardCounts = {
    saved: 0,
    applied: 0,
    inReview: 0,
    interview: 0,
    offer: 0,
    rejected: 0,
    withdrawn: 0,
  };
  for (const a of apps) {
    switch (a.status) {
      case "saved":
        counts.saved++;
        break;
      case "applied":
        counts.applied++;
        break;
      case "in_review":
        counts.inReview++;
        break;
      case "interview":
        counts.interview++;
        break;
      case "offer":
        counts.offer++;
        break;
      case "rejected":
        counts.rejected++;
        break;
      case "withdrawn":
        counts.withdrawn++;
        break;
    }
  }
  return counts;
}

function buildSuggestions(
  profile: Profile | null,
  docsLinked: number,
  appsCount: number,
): string[] {
  const out: string[] = [];
  if (!profile || !profile.onboarding_completed) {
    out.push("Finish your profile so the AI mentor can match you to opportunities.");
  }
  if (docsLinked === 0) {
    out.push("Link at least your Aadhaar via Digilocker to speed up applications.");
  } else if (docsLinked < 2) {
    out.push("Link a second document (PAN or marksheet) to improve trust signals.");
  }
  if (appsCount === 0) {
    out.push("Browse opportunities and save a few that catch your eye.");
  } else if (appsCount > 0 && profile && !profile.budget_inr) {
    out.push("Add your budget so we can filter opportunities you can afford.");
  }
  return out;
}
