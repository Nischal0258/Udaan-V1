/**
 * Public Terms of Service page.
 *
 * URL: /terms
 *
 * Version-pinned. Referenced from signup and from the legal-footer
 * link. Plain-English; not legal advice.
 */
import Link from "next/link";

export const metadata = {
  title: "Terms of Service — Borderless Opportunities",
  description: "Terms of using the Borderless Opportunities platform.",
};

export default function TermsPage() {
  return (
    <article className="prose prose-gray mx-auto max-w-3xl px-4 py-12 dark:prose-invert sm:px-6">
      <h1>Terms of Service</h1>
      <p className="text-sm text-gray-500">Version 1.0.0 · Last updated 2026-07-05 · Effective 2026-07-05</p>

      <h2>1. Acceptance</h2>
      <p>
        By creating an account on Borderless Opportunities, you agree to these Terms of Service
        and to our <Link href="/privacy">Privacy Policy</Link>. If you do not agree, do not
        create an account. You must be at least 16 years old to use the platform; if you are
        between 16 and 18, you confirm that a parent or guardian has reviewed these terms.
      </p>

      <h2>2. The service</h2>
      <p>
        We provide (a) a discovery layer that surfaces study, work, scholarship, and
        professional opportunities abroad, (b) a profile builder to match you with those
        opportunities, (c) an AI mentor that answers questions grounded in your profile and the
        opportunity database, and (d) optional document and tax-identifier management to
        streamline applications.
      </p>
      <p>
        We are <strong>not</strong> a university, employer, visa agent, or financial advisor.
        Information surfaced by the platform is provided &ldquo;as is&rdquo; and is not a guarantee of
        admission, employment, scholarship, or visa outcome.
      </p>

      <h2>3. Your account</h2>
      <ul>
        <li>You agree to provide accurate, current information and to keep it updated.</li>
        <li>You are responsible for keeping your phone and account secure.</li>
        <li>You agree not to impersonate another person, share your account, or use the platform for unlawful purposes.</li>
        <li>We may suspend or terminate your account for breach of these terms, with or without notice.</li>
      </ul>

      <h2>4. AI mentor</h2>
      <p>
        The AI mentor is a tool, not a substitute for professional advice. You should verify
        any critical fact (deadlines, fees, eligibility, visa requirements) with the issuing
        institution before relying on it. Every response that mentions an opportunity is
        accompanied by a citation link; click the link to see the source.
      </p>
      <p>
        Conversations are stored in the <code>agent_sessions</code> table to provide
        short-term memory within a session, and the key facts (preferences, goals) are stored
        in the <code>agent_memory</code> table for long-term memory. You can delete any memory
        key or all of them from <Link href="/settings/privacy">/settings/privacy</Link>.
      </p>

      <h2>5. Paid services</h2>
      <p>
        The platform is free for v1. If we introduce paid services in the future, we will
        notify you at least 30 days in advance and obtain fresh consent before charging.
      </p>

      <h2>6. Refunds and cancellation</h2>
      <p>
        Since v1 is free, no refunds apply. If you delete your account, we honour the 30-day
        grace period (you can sign in again to cancel). After 30 days the purge is irreversible.
      </p>

      <h2>7. Intellectual property</h2>
      <p>
        We own the platform, the design, and the underlying code. You own your profile data,
        your documents, and your conversations. You grant us a limited, non-exclusive,
        royalty-free license to host, process, and display your content for the purpose of
        providing the service to you. You can revoke this license at any time by deleting
        your account.
      </p>

      <h2>8. Limitation of liability</h2>
      <p>
        To the maximum extent permitted by law, we are not liable for indirect, incidental,
        or consequential damages. Our total liability for any claim arising from these terms
        or your use of the platform is limited to INR 1,000 or the amount you paid us in the
        12 months before the claim, whichever is greater.
      </p>

      <h2>9. Indemnity</h2>
      <p>
        You agree to indemnify us for any third-party claim arising from your breach of these
        terms or your misuse of the platform.
      </p>

      <h2>10. Governing law and dispute resolution</h2>
      <p>
        These terms are governed by the laws of India. Disputes are subject to the exclusive
        jurisdiction of the courts of Bengaluru, Karnataka, except where a consumer forum in
        your place of residence has jurisdiction. We will first attempt to resolve any dispute
        through the grievance redressal mechanism in our <Link href="/privacy">Privacy Policy</Link>.
      </p>

      <h2>11. Changes to these terms</h2>
      <p>
        Material changes will be notified in-app at least 14 days before they take effect.
        Non-material changes (typos, clarifications) will be reflected in the version number
        without notification. The current version is <strong>1.0.0</strong>.
      </p>

      <h2>12. Contact</h2>
      <p>
        For any question about these terms, email{" "}
        <a href="mailto:legal@borderless-opps.in">legal@borderless-opps.in</a>.
      </p>
    </article>
  );
}
