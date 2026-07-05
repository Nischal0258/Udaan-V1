-- Migration: 20260702000014_align_enums.sql
-- Purpose: Expand the partnership_type enum to match the WP-7 Zod schema
--          (which allows 'research', 'exchange', 'scholarship', 'internship',
--          'twinning', 'other'). The original migration 1 only created
--          ('academic', 'scholarship', 'research', 'exchange'); the
--          university-store schema and the schema-test expect the full
--          set, so this migration widens the DB enum to match.
--
-- ALTER TYPE ... ADD VALUE cannot be used in the same transaction it was
-- created in. Each migration in apply-migrations.ts runs in its own
-- transaction, so this is safe here. After this migration the new
-- values are usable in subsequent transactions (and re-runs of the
-- same migration via IF NOT EXISTS).
--
-- This migration also documents the (already-aligned) opportunity_status
-- enum so the next agent has an explicit reference.

-- =====================================================================
-- partnership_type — add the three missing values
-- =====================================================================

ALTER TYPE partnership_type ADD VALUE IF NOT EXISTS 'internship';
ALTER TYPE partnership_type ADD VALUE IF NOT EXISTS 'twinning';
ALTER TYPE partnership_type ADD VALUE IF NOT EXISTS 'other';

-- =====================================================================
-- opportunity_status — reference note
-- =====================================================================
-- Values: ('draft', 'published', 'closed'). Already aligned with the
-- WP-8 schema (OPPORTUNITY_STATUSES). Seed data uses 'published'.
-- No change needed.

-- =====================================================================
-- university_status — reference note
-- =====================================================================
-- Values: ('prospect', 'active', 'paused', 'terminated'). The Zod
-- schema uses 'terminated' (not 'former' as a stale earlier draft
-- suggested). No change needed.
