/**
 * Database types. Mirrors the SQL schema in supabase/migrations/.
 *
 * In a future iteration, generate this from the live DB using:
 *   npx supabase gen types typescript --local > src/lib/db.types.ts
 *
 * For v1, hand-written to keep the project dependency-free at the type level.
 */

export type UserRole = "student" | "university_admin" | "platform_admin";

export type IntendedProgramType =
  | "undergraduate"
  | "masters"
  | "mba"
  | "phd"
  | "professional"
  | "scholarship"
  | "internship"
  | "other";

export type PartnershipType = "academic" | "scholarship" | "research" | "exchange";
export type PartnershipStatus = "active" | "paused" | "terminated";
export type UniversityStatus = "prospect" | "active" | "paused" | "terminated";

export type OpportunityType = "study" | "work" | "professional" | "scholarship";
export type OpportunityStatus = "draft" | "published" | "closed";

export type ApplicationStatus =
  | "saved"
  | "applied"
  | "in_review"
  | "interview"
  | "offer"
  | "rejected"
  | "withdrawn";

export type SessionStatus = "active" | "completed" | "failed" | "abandoned";

export type ConsentPurpose =
  | "account_creation"
  | "profile_storage"
  | "mentor_chat_memory"
  | "document_storage"
  | "marketing_emails"
  | "analytics"
  | "third_party_sharing";

export type DigilockerDocType =
  | "aadhaar"
  | "pan"
  | "degree"
  | "marksheet_10th"
  | "marksheet_12th"
  | "marksheet_graduation"
  | "passport"
  | "driving_license"
  | "other";

export interface User {
  id: string;
  phone: string | null;
  phone_verified: boolean;
  role: UserRole;
  full_name: string | null;
  date_of_birth: string | null;
  is_minor: boolean;
  is_deleted: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  user_id: string;
  target_countries: string[];
  intended_program_type: IntendedProgramType | null;
  budget_inr: number | null;
  current_education_level: string | null;
  current_institution: string | null;
  graduation_year: number | null;
  gpa: number | null;
  english_test: EnglishTest | null;
  work_experience_years: number;
  preferred_intake: string | null;
  bio: string | null;
  avatar_url: string | null;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface EnglishTest {
  type: "IELTS" | "TOEFL" | "PTE" | "Duolingo" | "other";
  score: number;
  date: string;
  expiry: string;
}

export interface University {
  id: string;
  name: string;
  slug: string;
  country: string;
  city: string | null;
  website: string | null;
  logo_url: string | null;
  description: string | null;
  founded_year: number | null;
  ranking_global: number | null;
  status: UniversityStatus;
  created_at: string;
  updated_at: string;
}

export interface Partnership {
  id: string;
  university_id: string;
  partnership_type: PartnershipType;
  partnership_since: string;
  partnership_until: string | null;
  document_url: string | null;
  notes: string | null;
  status: PartnershipStatus;
  created_at: string;
  updated_at: string;
}

export interface Opportunity {
  id: string;
  type: OpportunityType;
  title: string;
  slug: string | null;
  description: string;
  short_summary: string | null;
  host_organization: string;
  country: string;
  city: string | null;
  program: string | null;
  university_id: string | null;
  deadline: string | null;
  tuition_or_cost_inr: number | null;
  currency_native: string | null;
  cost_native: number | null;
  eligibility: string | null;
  language_requirements: string | null;
  application_url: string | null;
  tags: string[];
  status: OpportunityStatus;
  embedding: number[] | null;
  created_at: string;
  updated_at: string;
  published_at: string | null;
}

export interface Application {
  id: string;
  student_id: string;
  opportunity_id: string;
  status: ApplicationStatus;
  notes: string | null;
  external_ref: string | null;
  applied_at: string | null;
  decision_at: string | null;
  decision_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AgentSession {
  id: string;
  student_id: string;
  thread_id: string;
  parent_session: string | null;
  intent: string | null;
  sub_agent: string | null;
  messages: AgentMessage[];
  cost_usd: number;
  token_count_in: number;
  token_count_out: number;
  status: SessionStatus;
  started_at: string;
  ended_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AgentMessage {
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  tool_calls?: { name: string; args: unknown; result?: unknown }[];
  timestamp: string;
}

export interface AuditLogEntry {
  id: number;
  user_id: string | null;
  action: string;
  resource_type: string | null;
  resource_id: string | null;
  ip_address: string | null;
  user_agent: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ConsentRecord {
  id: string;
  user_id: string;
  purpose: ConsentPurpose;
  granted: boolean;
  policy_version: string;
  ip_address: string | null;
  user_agent: string | null;
  parent_id: string | null;
  created_at: string;
}

export interface DigilockerDocument {
  id: string;
  user_id: string;
  doc_uri: string;
  doc_type: DigilockerDocType;
  document_data: Record<string, unknown>;
  consent_id: string;
  issuer: string | null;
  issued_at: string | null;
  expires_at: string | null;
  fetched_at: string;
  revoked_at: string | null;
  created_at: string;
}

export interface TaxIdentifier {
  id: string;
  user_id: string;
  jurisdiction: string;
  identifier_type: string;
  encrypted_value: string; // base64-encoded
  last4: string;
  verified: boolean;
  verified_at: string | null;
  verified_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaxIdRegistryEntry {
  jurisdiction: string;
  identifier_type: string;
  display_name: string;
  regex_pattern: string | null;
  checksum_fn: string | null;
  is_active: boolean;
  created_at: string;
}

export interface AccountDeletionQueueEntry {
  id: string;
  user_id: string;
  reason: string;
  note: string | null;
  requested_at: string;
  scheduled_for: string;
  status: "pending" | "cancelled" | "purged" | "failed";
  cancelled_at: string | null;
  purged_at: string | null;
  error: string | null;
}

export type GrievanceStatus = "open" | "acknowledged" | "in_progress" | "resolved" | "rejected";
export type GrievanceCategory =
  | "data_export"
  | "data_correction"
  | "data_deletion"
  | "consent_withdrawal"
  | "unauthorized_access"
  | "other";

export interface Grievance {
  id: string;
  user_id: string;
  subject: string;
  body: string;
  category: GrievanceCategory;
  contact_email: string | null;
  status: GrievanceStatus;
  resolution_note: string | null;
  assigned_to: string | null;
  acknowledged_at: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export type NomineeRelationship = "parent" | "guardian" | "spouse" | "sibling" | "other";
/** Canonical permissions a principal can grant to a nominee. */
export const NOMINEE_PERMISSIONS = [
  "read_profile",
  "request_export",
  "request_correction",
  "file_grievance",
] as const;
export type NomineePermission = (typeof NOMINEE_PERMISSIONS)[number];

export interface Nominee {
  id: string;
  user_id: string;
  full_name: string;
  relationship: NomineeRelationship;
  email: string | null;
  phone: string | null;
  permissions: NomineePermission[];
  is_active: boolean;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
}

// =====================================================================
// Convenience table-mapped types for Supabase queries
// =====================================================================

export interface Database {
  public: {
    Tables: {
      users: { Row: User; Insert: Partial<User> & { id: string }; Update: Partial<User> };
      profiles: { Row: Profile; Insert: Partial<Profile> & { user_id: string }; Update: Partial<Profile> };
      universities: {
        Row: University;
        Insert: Omit<University, "id" | "created_at" | "updated_at"> & {
          id?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<University>;
      };
      partnerships: {
        Row: Partnership;
        Insert: Omit<Partnership, "id" | "created_at" | "updated_at"> & {
          id?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Partnership>;
      };
      opportunities: {
        Row: Opportunity;
        Insert: Omit<Opportunity, "id" | "created_at" | "updated_at"> & {
          id?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Opportunity>;
      };
      applications: {
        Row: Application;
        Insert: Omit<Application, "id" | "created_at" | "updated_at"> & {
          id?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Application>;
      };
      agent_sessions: {
        Row: AgentSession;
        Insert: Omit<AgentSession, "id" | "created_at" | "updated_at" | "started_at"> & {
          id?: string;
          started_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<AgentSession>;
      };
      audit_log: {
        Row: AuditLogEntry;
        Insert: Omit<AuditLogEntry, "id" | "created_at"> & {
          id?: number;
          created_at?: string;
        };
        Update: never; // append-only
      };
      consent_records: {
        Row: ConsentRecord;
        Insert: Omit<ConsentRecord, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: never; // append-only
      };
      digilocker_documents: {
        Row: DigilockerDocument;
        Insert: Omit<DigilockerDocument, "id" | "created_at" | "fetched_at"> & {
          id?: string;
          created_at?: string;
          fetched_at?: string;
        };
        Update: Partial<DigilockerDocument>;
      };
      tax_identifiers: {
        Row: TaxIdentifier;
        Insert: Omit<TaxIdentifier, "id" | "created_at" | "updated_at"> & {
          id?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<TaxIdentifier>;
      };
      tax_id_registry: {
        Row: TaxIdRegistryEntry;
        Insert: Omit<TaxIdRegistryEntry, "created_at"> & { created_at?: string };
        Update: Partial<TaxIdRegistryEntry>;
      };
      account_deletion_queue: {
        Row: AccountDeletionQueueEntry;
        Insert: Omit<AccountDeletionQueueEntry, "id" | "requested_at" | "scheduled_for" | "status"> & {
          id?: string;
          requested_at?: string;
          scheduled_for?: string;
          status?: AccountDeletionQueueEntry["status"];
        };
        Update: Partial<AccountDeletionQueueEntry>;
      };
      grievances: {
        Row: Grievance;
        Insert: Omit<Grievance, "id" | "created_at" | "updated_at" | "status" | "acknowledged_at" | "resolved_at" | "resolution_note" | "assigned_to"> & {
          id?: string;
          status?: GrievanceStatus;
          acknowledged_at?: string | null;
          resolved_at?: string | null;
          resolution_note?: string | null;
          assigned_to?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Grievance>;
      };
      nominees: {
        Row: Nominee;
        Insert: Omit<Nominee, "id" | "created_at" | "updated_at" | "is_active" | "verified_at"> & {
          id?: string;
          is_active?: boolean;
          verified_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Nominee>;
      };
    };
    Views: {
      current_consents: { Row: Omit<ConsentRecord, "parent_id" | "ip_address" | "user_agent"> };
    };
    Functions: {
      match_opportunities: {
        Args: {
          query_embedding: number[];
          match_count?: number;
          match_threshold?: number;
          filter_country?: string;
          filter_type?: OpportunityType;
        };
        Returns: Array<{
          id: string;
          title: string;
          short_summary: string | null;
          host_organization: string;
          country: string;
          type: OpportunityType;
          deadline: string | null;
          similarity: number;
        }>;
      };
    };
  };
}
