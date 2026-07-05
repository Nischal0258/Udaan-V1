import type { Metadata } from "next";
import { MentorChat } from "./MentorChat";

export const metadata: Metadata = {
  title: "AI Mentor",
  description: "Ask our AI mentor about study, work, and scholarship opportunities abroad.",
};

export default function MentorPage() {
  return (
    <section className="mx-auto max-w-4xl space-y-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">AI Mentor</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          The mentor is mediated by our multi-agent supervisor. Every response is grounded in
          your profile, the opportunity database, and platform policies.
        </p>
      </header>
      <MentorChat />
    </section>
  );
}
