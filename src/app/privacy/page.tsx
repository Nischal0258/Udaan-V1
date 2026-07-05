/**
 * Public Privacy Policy page.
 *
 * URL: /privacy
 *
 * This page is the canonical, version-pinned privacy policy for the
 * platform. It is referenced from every data-collection surface
 * (signup, digilocker fetch, mentor memory) and from the
 * /settings/privacy page. Policy version: 1.0.0.
 */
import Link from "next/link";

export const metadata = {
  title: "Privacy Policy — Borderless Opportunities",
  description:
    "How we collect, store, share, and protect your personal data. DPDPA 2023 compliant.",
};

export default function PrivacyPolicyPage() {
  return (
    <article className="prose prose-gray mx-auto max-w-3xl px-4 py-12 dark:prose-invert sm:px-6">
      <h1>Privacy Policy</h1>
      <p className="text-sm text-gray-500">Version 1.0.0 · Last updated 2026-07-05 · Effective 2026-07-05</p>

      <h2>1. Who we are</h2>
      <p>
        We are <strong>Borderless Opportunities</strong>, a platform that helps Indian students
        discover and apply to study, work, scholarship, and professional opportunities abroad.
        This Privacy Policy explains what personal data we collect, why we collect it, how we
        store it, who we share it with, and how you can exercise your rights.
      </p>
      <p>
        The applicable data-protection law is the <strong>Digital Personal Data Protection
        Act, 2023 (DPDPA)</strong> read with the Information Technology Act, 2000. If you are
        an EU/EEA resident, GDPR also applies; if you are a California resident, the CCPA/CPRA
        also applies. Where the laws diverge, we follow the stricter rule.
      </p>

      <h2>2. What we collect</h2>
      <h3>Account data</h3>
      <ul>
        <li>Phone number (used for one-time-password login, never shown publicly)</li>
        <li>Full name (collected on first signup; editable in /me)</li>
        <li>Role (student, university_admin, platform_admin)</li>
      </ul>
      <h3>Profile data (optional)</h3>
      <ul>
        <li>Education history, GPA, graduation year, English-test scores, bio</li>
        <li>Budget (in LPA), preferred intake, preferred countries</li>
      </ul>
      <h3>Documents (only with your consent)</h3>
      <ul>
        <li>Digilocker documents (Aadhaar, PAN, marksheets, degree, passport, driving licence)</li>
        <li>International tax identifiers (SSN, ITIN, EIN, SIN, NIN, Steuer-ID, etc.)</li>
      </ul>
      <h3>Usage data</h3>
      <ul>
        <li>Audit log: every state change (login, profile edit, application status, etc.)</li>
        <li>Agent session transcripts (stored in the `agent_sessions` table)</li>
        <li>Long-term memory: preferences, goals, constraints (stored in the `agent_memory` table)</li>
      </ul>

      <h2>3. Why we collect it (purposes)</h2>
      <ul>
        <li><strong>Account creation & login</strong> (consent required)</li>
        <li><strong>Profile storage</strong> (consent required; used to recommend opportunities)</li>
        <li><strong>Document storage</strong> (consent required; used to share documents with partner universities and employers on your instruction)</li>
        <li><strong>Mentor chat memory</strong> (consent required; used to give you better advice across sessions)</li>
        <li><strong>Tax identifier storage</strong> (consent required; used to issue stipend / fee receipts)</li>
        <li><strong>Marketing emails</strong> (optional, opt-in)</li>
        <li><strong>Analytics</strong> (anonymous, opt-in)</li>
        <li><strong>Third-party sharing</strong> (only with your explicit instruction per opportunity)</li>
      </ul>
      <p>
        You can withdraw consent for any purpose at any time from <Link href="/settings/privacy">/settings/privacy</Link>.
        Withdrawal does not affect the lawfulness of processing before withdrawal.
      </p>

      <h2>4. How we store it</h2>
      <ul>
        <li>Database: Supabase Postgres in <code>ap-south-1</code> (Mumbai region, India).</li>
        <li>Encryption at rest: AES-256 (Supabase-managed disk encryption).</li>
        <li>Encryption in transit: TLS 1.2+ (HSTS enabled).</li>
        <li>Encryption of sensitive fields: tax identifiers are encrypted with pgcrypto using a per-transaction symmetric key set via <code>set_config</code> from inside SQL RPCs. The key never leaves the database.</li>
        <li>Digilocker documents: raw Aadhaar/PAN are never sent to the UI. Only redacted previews are returned.</li>
        <li>Row-Level Security (RLS) is enabled and <code>FORCE</code>-enabled on every personal-data table. A user can only read/write their own rows; the platform_admin role has its own narrowed policy.</li>
      </ul>

      <h2>5. Who we share it with</h2>
      <ul>
        <li><strong>Partner universities and employers</strong>: only the slice of your profile and documents that you explicitly authorise when you click &ldquo;Apply&rdquo; or &ldquo;Share&rdquo;. You can revoke per-document and per-application from /documents and /my-applications.</li>
        <li><strong>Sub-processors</strong>: Supabase (Postgres + auth), Vercel (hosting), MSG91 (OTP delivery), Google Gemini (LLM). Each has signed a data-processing agreement covering DPDPA/GDPR/CCPA.</li>
        <li><strong>Government authorities</strong>: only when compelled by a valid legal order under the Information Technology Act, 2000 or the Bharatiya Nagarik Suraksha Sanhita, 2023.</li>
      </ul>
      <p>We do <strong>not</strong> sell your personal data.</p>

      <h2>6. How long we keep it</h2>
      <ul>
        <li>Account data: until you delete your account.</li>
        <li>Profile data: until you delete your account.</li>
        <li>Documents: until you revoke them or delete your account, whichever is earlier.</li>
        <li>Tax identifiers: until you delete them or delete your account, whichever is earlier.</li>
        <li>Agent memory: until you delete it (per-key) or delete your account, whichever is earlier.</li>
        <li>Audit log: 7 years (regulatory requirement for financial data; we keep it across the platform for consistency).</li>
        <li>Deleted accounts: soft-deleted for 30 days (you can cancel by signing in), then hard-purged.</li>
      </ul>

      <h2>7. Your rights under DPDPA</h2>
      <ol>
        <li><strong>Right to access</strong> — you can request a copy of your data at any time from <Link href="/settings/privacy">/settings/privacy</Link> (Export data tab).</li>
        <li><strong>Right to correction</strong> — you can correct inaccurate or incomplete data from /settings/privacy (Correct data tab) or by editing /me directly.</li>
        <li><strong>Right to erasure</strong> — you can delete your account from /settings/privacy (Delete account tab). We have a 30-day grace period.</li>
        <li><strong>Right to withdraw consent</strong> — for any purpose, from /settings/privacy (Withdraw consent tab).</li>
        <li><strong>Right to grievance redressal</strong> — you can file a grievance from /settings/privacy (File a grievance tab). We acknowledge within 7 days and resolve within 30 days as required by DPDPA §14.</li>
        <li><strong>Right to nominate</strong> — you can appoint a nominee to act on your behalf from /settings/privacy (Nominees tab).</li>
      </ol>
      <p>
        For any of these rights that you cannot exercise online, email{" "}
        <a href="mailto:privacy@borderless-opps.in">privacy@borderless-opps.in</a> from the
        address linked to your account. We respond within 30 days as required by DPDPA §13.
      </p>

      <h2>8. Children</h2>
      <p>
        The platform is intended for users aged <strong>16 and above</strong>. We do not
        knowingly collect data from children under 16. If you are a parent or guardian and
        believe your child has signed up, contact us at{" "}
        <a href="mailto:privacy@borderless-opps.in">privacy@borderless-opps.in</a> and we will
        delete the account within 7 days.
      </p>

      <h2>9. International transfers</h2>
      <p>
        Primary data resides in India (Supabase <code>ap-south-1</code>). LLM inference and
        embedding calls are made to Google Gemini; only the minimal prompt payload is sent,
        and no PII is included unless strictly required to answer the question. Gemini&rsquo;s
        data-processing addendum is available at <a href="https://cloud.google.com/gemini/docs/terms/data-processing-addendum">cloud.google.com/gemini/docs/terms/data-processing-addendum</a>.
      </p>

      <h2>10. Security</h2>
      <p>
        We follow industry-standard security practices: TLS-only, HSTS, AES-256 at rest, pgcrypto
        for sensitive fields, RLS on every personal-data table, audit logging on every state
        change, a documented threat model (see <code>docs/THREAT-MODEL.md</code>), and a
        deployment runbook (see <code>docs/RUNBOOK.md</code>). Session cookies are HMAC-signed
        JWTs with a 7-day TTL; roles are re-validated on every read.
      </p>

      <h2>11. Changes to this policy</h2>
      <p>
        Material changes to this policy will be notified in-app at least 14 days before they
        take effect. Non-material changes (typos, clarifications) will be reflected in the
        version number without notification. The current version is <strong>1.0.0</strong>.
      </p>

      <h2>12. Contact</h2>
      <p>
        Grievance Officer: <a href="mailto:grievance@borderless-opps.in">grievance@borderless-opps.in</a><br />
        Data Protection Officer: <a href="mailto:dpo@borderless-opps.in">dpo@borderless-opps.in</a><br />
        General privacy queries: <a href="mailto:privacy@borderless-opps.in">privacy@borderless-opps.in</a>
      </p>
    </article>
  );
}
