"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Briefcase, FileText, Sparkles, TrendingUp, ChevronRight, Zap, Target } from "lucide-react";
import type { DashboardPayload } from "@/lib/dashboard";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/dashboard");
        const json = (await r.json()) as DashboardPayload & { error?: string };
        if (!r.ok) {
          setError(json.error ?? "Failed to load dashboard");
          return;
        }
        setData(json);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Network error");
      }
    })();
  }, []);

  if (error) {
    return (
      <div className="rounded-3xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-200 backdrop-blur-md">
        <p className="font-bold mb-2 flex items-center gap-2"><Zap size={16} /> Something went wrong</p>
        {error}
      </div>
    );
  }
  
  if (!data) {
    return (
      <div className="flex h-full w-full flex-col justify-center items-center">
        <Sparkles className="text-white/20 animate-pulse mb-4" size={32} />
        <p className="text-sm font-medium tracking-wide text-white/50 animate-pulse uppercase">Syncing your universe...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full space-y-8 max-w-7xl mx-auto">
      {/* Header Area */}
      <header className="relative">
        <motion.div 
          initial={{ opacity: 0, scale: 0.8, filter: "blur(10px)" }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="absolute -top-10 -left-10 w-40 h-40 bg-blue-500/20 rounded-full blur-[60px] pointer-events-none"
        />
        <motion.h1 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-instrument font-extrabold text-5xl md:text-6xl tracking-tight mb-2 text-white"
        >
          Welcome to your space.
        </motion.h1>
        <motion.p 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-white/60 font-medium text-lg max-w-xl"
        >
          Your applications, documents, and next big moves, all in one cinematic view.
        </motion.p>
      </header>

      {/* Action Needed: Profile Setup */}
      {!data.onboardingCompleted && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Link href="/onboarding" className="group block relative overflow-hidden rounded-[2rem] border border-blue-400/30 bg-blue-500/10 p-6 md:p-8 shadow-2xl backdrop-blur-xl transition-all hover:bg-blue-500/20 hover:border-blue-400/50 hover:shadow-blue-500/20">
            <div className="absolute inset-0 bg-gradient-to-r from-blue-600/0 via-blue-400/10 to-blue-600/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000 ease-in-out" />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center border border-blue-400/30">
                  <Target className="text-blue-300" size={24} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white mb-1">Unlock your full potential</h2>
                  <p className="text-sm text-blue-200/80">Complete your profile to get personalized, high-converting opportunities.</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-sm font-bold text-blue-300 bg-blue-500/10 px-5 py-3 rounded-full border border-blue-400/20 group-hover:bg-blue-400 group-hover:text-black transition-colors">
                Setup Profile <ArrowRight size={16} />
              </div>
            </div>
          </Link>
        </motion.div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pb-20">
        
        {/* Left Column: Applications & Stats */}
        <div className="md:col-span-8 flex flex-col gap-6">
          
          {/* Top Stats Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard label="Saved" value={data.applications.counts.saved} delay={0.3} color="bg-purple-500/10" border="border-purple-500/20" text="text-purple-300" />
            <StatCard label="Applied" value={data.applications.counts.applied} delay={0.4} color="bg-blue-500/10" border="border-blue-500/20" text="text-blue-300" />
            <StatCard label="In Review" value={data.applications.counts.inReview + data.applications.counts.interview} delay={0.5} color="bg-amber-500/10" border="border-amber-500/20" text="text-amber-300" />
            <StatCard label="Offers" value={data.applications.counts.offer} delay={0.6} color="bg-emerald-500/10" border="border-emerald-500/20" text="text-emerald-300" />
          </div>

          {/* Activity Feed */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="rounded-[2rem] bg-white/[0.03] backdrop-blur-2xl border border-white/10 p-6 md:p-8 flex-1"
          >
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-xl font-bold text-white flex items-center gap-3">
                <Briefcase size={22} className="text-indigo-400" />
                Active Missions
              </h2>
              <Link href="/my-applications" className="text-sm font-semibold text-white/50 hover:text-white transition-colors flex items-center gap-1 group">
                View all <ChevronRight size={16} className="group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>

            {data.applications.recent.length === 0 ? (
              <div className="h-40 flex flex-col items-center justify-center text-center border-2 border-dashed border-white/10 rounded-2xl bg-white/5">
                <p className="text-sm text-white/50 mb-3">No active missions yet.</p>
                <Link href="/opportunities" className="text-sm font-bold text-black bg-white px-6 py-2.5 rounded-full hover:scale-105 transition-transform shadow-[0_0_20px_rgba(255,255,255,0.2)]">
                  Explore Opportunities
                </Link>
              </div>
            ) : (
              <ul className="space-y-4">
                {data.applications.recent.map((a, i) => (
                  <motion.li 
                    key={a.id} 
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.5 + i * 0.1 }}
                    className="group relative flex flex-col sm:flex-row sm:items-center justify-between p-4 md:p-5 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 hover:border-white/20 transition-all overflow-hidden"
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/0 via-indigo-500/5 to-indigo-500/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
                    <div className="relative z-10 mb-3 sm:mb-0">
                      <p className="font-bold text-white text-base group-hover:text-indigo-200 transition-colors">{a.opportunity.title}</p>
                      <p className="text-sm text-white/50 font-medium">
                        {a.opportunity.hostOrganization}
                      </p>
                    </div>
                    <span className="relative z-10 self-start sm:self-auto rounded-full bg-black/40 px-4 py-1.5 text-xs font-bold text-white/80 border border-white/10 uppercase tracking-wider backdrop-blur-md">
                      {labelForStatus(a.status)}
                    </span>
                  </motion.li>
                ))}
              </ul>
            )}
          </motion.div>
        </div>

        {/* Right Column: Documents & Suggestions */}
        <div className="md:col-span-4 flex flex-col gap-6">
          
          {/* Digital Wallet */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="rounded-[2rem] bg-gradient-to-b from-white/[0.05] to-transparent backdrop-blur-2xl border border-white/10 p-6 md:p-8"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <FileText size={20} className="text-emerald-400" />
                Digital Wallet
              </h2>
              <Link href="/documents" className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors border border-white/10">
                <ChevronRight size={16} className="text-white" />
              </Link>
            </div>
            
            <p className="text-sm font-medium text-white/50 mb-6">
              <span className="text-3xl font-black text-white mr-2">{data.documents.linked}</span> 
              verified doc{data.documents.linked === 1 ? "" : "s"}
            </p>

            {data.documents.summary.length > 0 ? (
              <div className="space-y-3">
                {data.documents.summary.slice(0, 3).map((d) => (
                  <div key={d.id} className="relative overflow-hidden rounded-xl p-4 border border-white/10 bg-black/40 shadow-sm group hover:border-emerald-500/30 transition-colors">
                    <p className="relative z-10 text-sm font-bold text-white/90">
                      {capitalize(d.docType.replaceAll("_", " "))}
                    </p>
                    {d.redacted.maskedId && (
                      <p className="relative z-10 text-xs text-white/40 mt-1 font-mono tracking-wider">
                        {d.redacted.maskedId}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center border-2 border-dashed border-white/10 rounded-2xl p-6 text-center bg-black/20">
                <p className="text-xs font-medium text-white/40 mb-4">Store your verified academic and identity documents securely.</p>
                <Link href="/documents" className="text-xs font-bold text-black bg-white/90 px-5 py-2 rounded-full hover:bg-white transition-colors">
                  Add Document
                </Link>
              </div>
            )}
          </motion.div>

          {/* Smart Insights */}
          {data.suggestions.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="rounded-[2rem] bg-gradient-to-br from-amber-500/10 to-rose-500/5 backdrop-blur-2xl border border-amber-500/20 p-6 md:p-8 flex-1"
            >
               <h2 className="text-lg font-bold text-white flex items-center gap-2 mb-6">
                <TrendingUp size={20} className="text-amber-400" />
                AI Insights
              </h2>
              <div className="space-y-4">
                {data.suggestions.map((s, i) => (
                  <div key={i} className="flex gap-3">
                    <div className="mt-0.5 w-1.5 h-1.5 rounded-full bg-amber-400 flex-shrink-0" />
                    <p className="text-sm font-medium text-amber-100/80 leading-relaxed">{s}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, delay, color, border, text }: { label: string; value: number, delay: number, color: string, border: string, text: string }) {
  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay, type: "spring", stiffness: 100 }}
      className={`rounded-[2rem] border ${border} ${color} p-5 backdrop-blur-md relative overflow-hidden group`}
    >
      <div className="absolute inset-0 bg-gradient-to-t from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
      <p className="text-4xl font-extrabold text-white mb-2 relative z-10">{value}</p>
      <p className={`text-xs font-bold uppercase tracking-wider ${text} relative z-10`}>{label}</p>
    </motion.div>
  );
}

function labelForStatus(s: string): string {
  switch (s) {
    case "saved": return "Saved";
    case "applied": return "Applied";
    case "in_review": return "In review";
    case "interview": return "Interview";
    case "offer": return "Offer";
    case "rejected": return "Rejected";
    case "withdrawn": return "Withdrawn";
    default: return s;
  }
}

function capitalize(s: string): string {
  return s.split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

