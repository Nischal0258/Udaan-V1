-- Migration: 20260702000012_expand_seed.sql
-- Purpose: Extend the original seed (5 universities, 0 opportunities) to the
--          spec target of 5 universities + 10 sample opportunities.
--
--          The original seed migration (_10_seed_data.sql) inserted 10
--          universities, which was over the documented target. This migration
--          trims the set to 5 and adds 10 opportunity rows that cover all
--          four opportunity types (study, work, professional, scholarship)
--          across the 5 universities plus 3 external organizations.
--
--          Idempotent. Safe to re-apply; deletes any excess universities,
--          ensures exactly the 5 listed remain, and inserts the 10
--          opportunities only if not already present (matched on slug).
--
--          Embedding values are NULL here; a separate back-fill script
--          (scripts/generate-embeddings.ts, added in WP-8) will populate them.

-- =====================================================================
-- Step 1: Trim universities to the documented 5
-- =====================================================================

-- Define the canonical 5 slugs as a temp table to avoid copy-paste.
CREATE TEMP TABLE _keep_unis(slug text) ON COMMIT DROP;
INSERT INTO _keep_unis(slug) VALUES
  ('stanford-university'),
  ('mit'),
  ('university-of-oxford'),
  ('eth-zurich'),
  ('tum');

-- Delete partnerships that reference universities outside the keep set.
-- CASCADE on FK would also clean partnerships, but doing it explicitly keeps
-- the migration legible.
DELETE FROM public.partnerships
WHERE university_id IN (
  SELECT id FROM public.universities
  WHERE slug NOT IN (SELECT slug FROM _keep_unis)
);

-- Delete opportunities that reference universities outside the keep set
-- (set their university_id to NULL rather than delete; opportunities stand alone).
UPDATE public.opportunities
SET university_id = NULL
WHERE university_id IN (
  SELECT id FROM public.universities
  WHERE slug NOT IN (SELECT slug FROM _keep_unis)
);

-- Finally, delete the extra universities themselves.
DELETE FROM public.universities
WHERE slug NOT IN (SELECT slug FROM _keep_unis);

DROP TABLE _keep_unis;

-- =====================================================================
-- Step 2: Ensure partnerships exist for all 5 universities
-- =====================================================================
-- The original seed created partnerships only for the first 4 universities
-- via a single INSERT. We add TUM and any missing ones idempotently.

INSERT INTO public.partnerships (university_id, partnership_type, partnership_since, status, notes)
SELECT id, 'academic', '2024-01-15'::date, 'active', 'Standard academic exchange agreement'
FROM public.universities
WHERE slug IN ('stanford-university', 'mit', 'university-of-oxford', 'eth-zurich', 'tum')
ON CONFLICT DO NOTHING;

-- =====================================================================
-- Step 3: Insert 10 sample opportunities covering all 4 types
-- =====================================================================
-- 10 rows total: 5 study, 2 work, 2 professional, 1 scholarship
-- Cost values are rough INR equivalents at 2026 rates; not live data.
-- Deadline is set to ~6 months out so the rows are "active" on first load.

INSERT INTO public.opportunities
  (type, title, slug, description, short_summary, host_organization, country,
   city, program, university_id, deadline, tuition_or_cost_inr, currency_native,
   cost_native, eligibility, language_requirements, application_url, tags, status)
VALUES
  -- 5 study programs
  (
    'study', 'MS in Computer Science (AI track)',
    'mit-ms-cs-ai',
    'Two-year Master of Science in Computer Science with a concentration in Artificial Intelligence. Includes a thesis option and 4-week industry capstone.',
    'Two-year CS master with an AI concentration at MIT.',
    'Massachusetts Institute of Technology', 'US', 'Cambridge, MA',
    'MS Computer Science', (SELECT id FROM public.universities WHERE slug = 'mit'),
    (CURRENT_DATE + INTERVAL '6 months')::timestamptz,
    6500000.00, 'USD', 78000.00,
    'B.Tech / B.E. in CS or related; TOEFL >= 100; GRE optional for 2026 cycle',
    'TOEFL 100 or IELTS 7.0',
    'https://www.eecs.mit.edu/academics/graduate-programs/',
    ARRAY['ai','machine-learning','research','stem'], 'published'
  ),
  (
    'study', 'MS in Data Science',
    'stanford-ms-ds',
    'Terminal MS degree in Stanford''s Data Science interdisciplinary program. Combines statistics, systems, and applied ML.',
    'Stanford MS in Data Science.',
    'Stanford University', 'US', 'Stanford, CA',
    'MS Data Science', (SELECT id FROM public.universities WHERE slug = 'stanford-university'),
    (CURRENT_DATE + INTERVAL '5 months')::timestamptz,
    7200000.00, 'USD', 86000.00,
    'Strong quantitative background; programming proficiency in Python; calculus + linear algebra',
    'TOEFL 100+',
    'https://mds.stanford.edu/',
    ARRAY['data-science','ml','stem'], 'published'
  ),
  (
    'study', 'MSc in Advanced Computer Science',
    'oxford-msc-acs',
    'One-year taught MSc covering advanced topics in algorithms, machine learning, and systems.',
    'Oxford MSc in Advanced Computer Science.',
    'University of Oxford', 'GB', 'Oxford',
    'MSc Advanced Computer Science', (SELECT id FROM public.universities WHERE slug = 'university-of-oxford'),
    (CURRENT_DATE + INTERVAL '4 months')::timestamptz,
    4500000.00, 'GBP', 41000.00,
    'First-class UK honours or equivalent (>= 65% in Indian system); strong CS background',
    'IELTS 7.5 (7.0 in each band)',
    'https://www.ox.ac.uk/admissions/graduate/courses/msc-advanced-computer-science',
    ARRAY['cs','algorithms','stem'], 'published'
  ),
  (
    'study', 'MSc in Data Science',
    'eth-msc-ds',
    'Two-year MSc jointly offered by the Computer Science and Mathematics departments. Rigorous quantitative curriculum.',
    'ETH Zurich MSc in Data Science.',
    'ETH Zurich', 'CH', 'Zurich',
    'MSc Data Science', (SELECT id FROM public.universities WHERE slug = 'eth-zurich'),
    (CURRENT_DATE + INTERVAL '5 months')::timestamptz,
    1800000.00, 'CHF', 18000.00,
    'B.Tech / B.E. in CS, EE, Math, or Physics; GPA >= 8.0/10; calculus + linear algebra + statistics',
    'IELTS 7.0 or TOEFL 100',
    'https://ethz.ch/en/studies/master/degree-programmes/engineering-sciences/data-science.html',
    ARRAY['data-science','ml','stem','europe'], 'published'
  ),
  (
    'study', 'MSc in Data Engineering',
    'tum-mse-de',
    'Two-year technical MSc in data engineering with an applied industry focus. Tuition is waived for international students in initial cohorts.',
    'TUM MSc in Data Engineering (tuition-free).',
    'Technical University of Munich', 'DE', 'Munich',
    'MSc Data Engineering', (SELECT id FROM public.universities WHERE slug = 'tum'),
    (CURRENT_DATE + INTERVAL '4 months')::timestamptz,
    0.00, 'EUR', 0.00,
    'B.Tech / B.E. in CS or related; CV; motivation letter; 2 recommendation letters',
    'IELTS 6.5 or TOEFL 88',
    'https://www.tum.de/en/studies/bachelors-masters/',
    ARRAY['data-engineering','stem','europe','tuition-free'], 'published'
  ),
  -- 2 work programs
  (
    'work', 'Software Engineering Intern (Summer 2026)',
    'sg-nus-intern-swe',
    'Paid 12-week summer internship for Indian undergraduates in NUS-affiliated labs. Visa sponsorship provided.',
    'NUS-affiliated SWE summer internship.',
    'National University of Singapore', 'SG', 'Singapore',
    'Summer Internship', NULL,
    (CURRENT_DATE + INTERVAL '2 months')::timestamptz,
    480000.00, 'SGD', 7800.00,
    'Indian pre-final or final year CS/EE student; CGPA >= 7.5; strong programming skills',
    'TOEFL 90 or IELTS 6.5',
    'https://www.nus.edu.sg/careers/',
    ARRAY['internship','software','asia','paid'], 'published'
  ),
  (
    'work', 'Graduate Research Assistant',
    'ethz-research-ra',
    'Two-year fully-funded research assistant position in the Scalable Parallel Computing Lab. Open to MS graduates.',
    'Fully-funded 2-year RA at ETH SPCL.',
    'ETH Zurich', 'CH', 'Zurich',
    'Research Assistantship', (SELECT id FROM public.universities WHERE slug = 'eth-zurich'),
    (CURRENT_DATE + INTERVAL '3 months')::timestamptz,
    0.00, 'CHF', 0.00,
    'MSc in CS or related; strong systems programming background; publications preferred',
    'English working language',
    'https://spcl.inf.ethz.ch/',
    ARRAY['research','funded','systems','europe'], 'published'
  ),
  -- 2 professional programs
  (
    'professional', 'Global Leadership Fellowship',
    'fr-sorbonne-fellowship',
    'One-year professional fellowship for Indian mid-career professionals in the cultural and policy sector.',
    'Sorbonne Global Leadership Fellowship.',
    'Sorbonne University', 'FR', 'Paris',
    'Professional Fellowship', NULL,
    (CURRENT_DATE + INTERVAL '3 months')::timestamptz,
    1200000.00, 'EUR', 12000.00,
    '5+ years professional experience; leadership role; English + French B2 preferred',
    'English; French B2 preferred',
    'https://www.sorbonne-universite.fr/en/professional-fellowship',
    ARRAY['fellowship','leadership','europe','france'], 'published'
  ),
  (
    'professional', 'PM Accelerator (8 weeks)',
    'in-iitb-pm-accel',
    'Intensive 8-week product management accelerator run by IIT Bombay faculty and visiting US PMs.',
    '8-week IIT Bombay PM accelerator.',
    'Indian Institute of Technology Bombay', 'IN', 'Mumbai',
    'Professional Certificate', NULL,
    (CURRENT_DATE + INTERVAL '1 month')::timestamptz,
    250000.00, 'INR', 250000.00,
    'Indian resident; 0-3 years work experience; selection by application + interview',
    'English',
    'https://www.iitb.ac.in/en/education/professional',
    ARRAY['product-management','india','professional'], 'published'
  ),
  -- 1 scholarship
  (
    'scholarship', 'Inlaks Shivdasani Foundation Scholarship',
    'inlaks-scholarship',
    'Up to USD 100,000 for Indian students under 30 pursuing postgraduate studies at top-50 global institutions. Covers tuition, living, and travel.',
    'Inlaks Scholarship up to USD 100k.',
    'Inlaks Shivdasani Foundation', 'IN', 'Mumbai',
    'Postgraduate Scholarship', NULL,
    (CURRENT_DATE + INTERVAL '2 months')::timestamptz,
    8300000.00, 'USD', 100000.00,
    'Indian citizen; under 30; minimum 65% in previous degree; admission to a top-50 ranked program',
    'English',
    'https://www.inlaksfoundation.org/',
    ARRAY['scholarship','india','fully-funded'], 'published'
  )
ON CONFLICT (slug) DO NOTHING;
