"use client";

/**
 * /my-applications — God-Level UI/UX Application Tracker.
 *
 * Renders student applications with status pipelines, filters, analytics cards,
 * glassmorphic aesthetics, and interactive status transitions.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Briefcase, 
  Building2, 
  MapPin, 
  Calendar, 
  Search, 
  Sparkles, 
  ArrowUpRight, 
  Clock, 
  AlertCircle, 
  Trash2, 
  ChevronRight,
  Bookmark,
  Send,
  FileSearch,
  Award,
  XCircle,
  RotateCcw
} from "lucide-react";
import { APPLICATION_STATUS_TRANSITIONS } from "@/lib/schemas/opportunity";
import type { ApplicationStatus } from "@/lib/db.types";
import { cn } from "@/lib/utils";

interface ApplicationRow {
  id: string;
  status: ApplicationStatus;
  notes: string | null;
  opportunity_id: string;
  updated_at: string;
}

interface OpportunityLite {
  id: string;
  title: string;
  type: string;
  host_organization: string;
  country: string;
  city: string | null;
  deadline: string | null;
}

interface ListResponse {
  applications: ApplicationRow[];
  opportunities: Record<string, OpportunityLite>;
  error?: string;
}

export default function MyApplicationsPage() {
  const [data, setData] = useState<ListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<string>("all");

  const reload = useCallback(async () => {
    setError(null);
    try {
      const r = await fetch("/api/applications");
      const json = (await r.json()) as ListResponse & { error?: string };
      if (!r.ok) {
        setError(json.error ?? "Failed to load applications");
        return;
      }
      const opps: Record<string, OpportunityLite> = {};
      await Promise.all(
        json.applications.map(async (a) => {
          try {
            const rr = await fetch(`/api/opportunities/${a.opportunity_id}`);
            const jj = (await rr.json()) as { opportunity?: OpportunityLite };
            if (jj.opportunity) opps[a.opportunity_id] = jj.opportunity;
          } catch {
            // skip missing details
          }
        }),
      );
      setData({ applications: json.applications, opportunities: opps });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function transition(id: string, next: ApplicationStatus) {
    setBusyId(id);
    setError(null);
    try {
      const r = await fetch(`/api/applications/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const json = (await r.json()) as { error?: string };
      if (!r.ok) {
        setError(json.error ?? "Failed to update status");
        return;
      }
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: string) {
    if (!confirm("Remove this application from your tracker?")) return;
    setBusyId(id);
    try {
      const r = await fetch(`/api/applications/${id}`, { method: "DELETE" });
      if (!r.ok) {
        const json = (await r.json()) as { error?: string };
        setError(json.error ?? "Failed to delete");
        return;
      }
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setBusyId(null);
    }
  }

  // Filter applications
  const filteredApps = useMemo(() => {
    if (!data?.applications) return [];
    return data.applications.filter((app) => {
      const opp = data.opportunities[app.opportunity_id];
      const titleMatch = opp?.title?.toLowerCase().includes(searchQuery.toLowerCase()) ?? true;
      const orgMatch = opp?.host_organization?.toLowerCase().includes(searchQuery.toLowerCase()) ?? true;
      const matchesSearch = searchQuery === "" || titleMatch || orgMatch;

      if (activeTab === "all") return matchesSearch;
      if (activeTab === "saved") return matchesSearch && app.status === "saved";
      if (activeTab === "applied") return matchesSearch && app.status === "applied";
      if (activeTab === "in_review") return matchesSearch && (app.status === "in_review" || app.status === "interview");
      if (activeTab === "offer") return matchesSearch && app.status === "offer";
      if (activeTab === "closed") return matchesSearch && (app.status === "rejected" || app.status === "withdrawn");
      return matchesSearch;
    });
  }, [data, searchQuery, activeTab]);

  // Counts for analytics badges
  const counts = useMemo(() => {
    if (!data?.applications) return { total: 0, saved: 0, applied: 0, review: 0, offer: 0 };
    return {
      total: data.applications.length,
      saved: data.applications.filter(a => a.status === "saved").length,
      applied: data.applications.filter(a => a.status === "applied").length,
      review: data.applications.filter(a => a.status === "in_review" || a.status === "interview").length,
      offer: data.applications.filter(a => a.status === "offer").length,
    };
  }, [data]);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-6 text-center">
        <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 mb-4">
          <AlertCircle size={32} />
        </div>
        <h3 className="text-xl font-bold text-white mb-2">Unable to Load Tracker</h3>
        <p className="text-sm text-gray-400 max-w-md mb-6">{error}</p>
        <button 
          onClick={() => void reload()} 
          className="px-6 py-2.5 rounded-full bg-white text-black font-semibold text-sm hover:bg-gray-200 transition-all shadow-lg"
        >
          Try Again
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col justify-center items-center min-h-[500px]">
        <div className="w-12 h-12 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin mb-4" />
        <p className="text-sm text-gray-400 font-medium animate-pulse">Syncing your application mission control...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full space-y-8 pb-20">
      {/* Header */}
      <header className="relative z-10">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-xs font-semibold text-indigo-300 mb-3 backdrop-blur-md">
          <Sparkles size={14} className="text-indigo-400" />
          <span>APPLICATION TRACKER</span>
        </div>
        <h1 className="font-sans font-extrabold text-3xl sm:text-5xl md:text-6xl tracking-tight text-white">
          Active Missions
        </h1>
        <p className="mt-2 text-sm sm:text-base text-gray-400 max-w-2xl">
          Track, manage, and transition your active global opportunities across saved, submitted, and offer phases.
        </p>
      </header>

      {/* Analytics Summary Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-xl flex flex-col justify-between hover:bg-white/[0.05] transition-all">
          <div className="flex items-center justify-between text-purple-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-purple-300">Saved</span>
            <Bookmark size={18} />
          </div>
          <span className="text-3xl font-extrabold text-white">{counts.saved}</span>
        </div>

        <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-xl flex flex-col justify-between hover:bg-white/[0.05] transition-all">
          <div className="flex items-center justify-between text-blue-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-300">Applied</span>
            <Send size={18} />
          </div>
          <span className="text-3xl font-extrabold text-white">{counts.applied}</span>
        </div>

        <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-xl flex flex-col justify-between hover:bg-white/[0.05] transition-all">
          <div className="flex items-center justify-between text-amber-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">In Review</span>
            <FileSearch size={18} />
          </div>
          <span className="text-3xl font-extrabold text-white">{counts.review}</span>
        </div>

        <div className="p-5 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 backdrop-blur-xl flex flex-col justify-between hover:bg-emerald-500/10 transition-all shadow-[0_0_20px_rgba(16,185,129,0.05)]">
          <div className="flex items-center justify-between text-emerald-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300">Offers</span>
            <Award size={18} />
          </div>
          <span className="text-3xl font-extrabold text-white">{counts.offer}</span>
        </div>
      </div>

      {/* Control Bar: Search & Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6">
        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 md:pb-0 scrollbar-none">
          {[
            { id: "all", label: `All (${counts.total})` },
            { id: "saved", label: `Saved (${counts.saved})` },
            { id: "applied", label: `Applied (${counts.applied})` },
            { id: "in_review", label: `In Review (${counts.review})` },
            { id: "offer", label: `Offers (${counts.offer})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap border",
                activeTab === tab.id
                  ? "bg-white text-black border-white shadow-md"
                  : "bg-white/5 text-gray-400 border-white/10 hover:text-white hover:bg-white/10"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search Field */}
        <div className="relative w-full md:w-64">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" size={14} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search applications..."
            className="w-full bg-white/5 border border-white/10 rounded-full py-2 pl-9 pr-4 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500/50 transition-colors"
          />
        </div>
      </div>

      {/* Application Cards List */}
      {filteredApps.length === 0 ? (
        <div className="rounded-[2rem] bg-white/[0.02] border border-white/10 p-12 text-center flex flex-col items-center justify-center">
          <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 mb-4">
            <Briefcase size={28} />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">No applications found</h3>
          <p className="text-sm text-gray-400 max-w-sm mb-6">
            {searchQuery
              ? "No applications match your search criteria."
              : "You haven't saved or submitted any applications yet."}
          </p>
          <Link
            href="/opportunities"
            className="px-6 py-3 rounded-full bg-white text-black font-semibold text-sm hover:bg-gray-200 transition-transform hover:scale-105 shadow-lg flex items-center gap-2"
          >
            Browse Opportunities <ChevronRight size={16} />
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <AnimatePresence>
            {filteredApps.map((a) => {
              const opp = data.opportunities[a.opportunity_id];
              const allowed = APPLICATION_STATUS_TRANSITIONS[a.status] ?? [];
              const statusConfig = getStatusConfig(a.status);

              return (
                <motion.div
                  key={a.id}
                  layout
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.25 }}
                  className="group relative rounded-2xl bg-white/[0.03] border border-white/10 p-6 backdrop-blur-xl hover:bg-white/[0.05] hover:border-white/20 transition-all overflow-hidden"
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
                    {/* Left Details */}
                    <div className="flex items-start gap-4 flex-1">
                      {/* Host Org Avatar Icon */}
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-white/10 flex items-center justify-center text-white font-extrabold text-lg shrink-0 shadow-inner">
                        {opp?.host_organization ? opp.host_organization[0].toUpperCase() : "O"}
                      </div>

                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/opportunities/${a.opportunity_id}`}
                            className="text-lg font-bold text-white hover:text-indigo-300 transition-colors flex items-center gap-1.5 group-hover:underline underline-offset-4"
                          >
                            {opp ? opp.title : `Opportunity ${a.opportunity_id.slice(0, 8)}...`}
                            <ArrowUpRight size={16} className="text-gray-500 group-hover:text-indigo-300 transition-colors" />
                          </Link>
                        </div>

                        {opp && (
                          <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-xs text-gray-400 font-medium">
                            <span className="flex items-center gap-1 text-gray-300">
                              <Building2 size={13} className="text-indigo-400" />
                              {opp.host_organization}
                            </span>
                            <span className="flex items-center gap-1">
                              <MapPin size={13} className="text-gray-500" />
                              {opp.city ? `${opp.city}, ` : ""}{opp.country}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-gray-300 uppercase tracking-wider text-[10px]">
                              {opp.type}
                            </span>
                            {opp.deadline && (
                              <span className="flex items-center gap-1 text-amber-400/90">
                                <Calendar size={13} />
                                Deadline: {opp.deadline}
                              </span>
                            )}
                          </div>
                        )}

                        {a.notes && (
                          <p className="text-xs text-gray-400 bg-black/30 p-2.5 rounded-lg border border-white/5 mt-2">
                            <strong className="text-white font-semibold">Note:</strong> {a.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right Status Badge */}
                    <div className="flex flex-col md:items-end gap-2 shrink-0">
                      <span className={cn("inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border shadow-sm backdrop-blur-md", statusConfig.className)}>
                        <statusConfig.icon size={14} />
                        {statusConfig.label}
                      </span>
                      <span className="text-[11px] text-gray-500 font-medium flex items-center gap-1">
                        <Clock size={11} /> Updated {new Date(a.updated_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  {/* Status Pipeline Progress Indicator */}
                  <div className="mt-6 pt-4 border-t border-white/10">
                    <div className="flex items-center justify-between text-xs text-gray-400 mb-2">
                      <span className="font-semibold text-gray-300">Pipeline Stage:</span>
                      <span className="text-indigo-300 font-medium">{statusConfig.stageText}</span>
                    </div>
                    <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden flex gap-1 p-0.5 border border-white/5">
                      <div className={cn("h-full rounded-full transition-all duration-500", statusConfig.progressWidth, statusConfig.barColor)} />
                    </div>
                  </div>

                  {/* Action Transition Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-4 border-t border-white/5">
                    {allowed.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-gray-400 mr-1">Move to:</span>
                        {allowed.map((next) => {
                          const nextConfig = getStatusConfig(next);
                          return (
                            <button
                              key={next}
                              type="button"
                              onClick={() => void transition(a.id, next)}
                              disabled={busyId === a.id}
                              className="px-3 py-1 rounded-full border border-white/10 bg-white/5 text-xs font-semibold text-white hover:bg-white/15 hover:border-white/30 transition-all disabled:opacity-50 flex items-center gap-1"
                            >
                              <nextConfig.icon size={12} className="text-gray-400" />
                              {nextConfig.label}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <span className="text-xs text-gray-500 italic">No further transitions available</span>
                    )}

                    {/* Delete Option */}
                    {(a.status === "saved" || a.status === "applied") && (
                      <button
                        type="button"
                        onClick={() => void remove(a.id)}
                        disabled={busyId === a.id}
                        className="text-xs font-semibold text-rose-400/80 hover:text-rose-300 transition-colors disabled:opacity-50 flex items-center gap-1 ml-auto"
                      >
                        <Trash2 size={13} />
                        Remove
                      </button>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

// Helper for status colors, badges, and progress bar widths
function getStatusConfig(status: ApplicationStatus) {
  switch (status) {
    case "saved":
      return {
        label: "Saved",
        icon: Bookmark,
        className: "bg-purple-500/10 text-purple-300 border-purple-500/30",
        barColor: "bg-purple-500",
        progressWidth: "w-[20%]",
        stageText: "Saved in shortlist",
      };
    case "applied":
      return {
        label: "Applied",
        icon: Send,
        className: "bg-blue-500/10 text-blue-300 border-blue-500/30",
        barColor: "bg-blue-500",
        progressWidth: "w-[40%]",
        stageText: "Submitted to organization",
      };
    case "in_review":
      return {
        label: "In Review",
        icon: FileSearch,
        className: "bg-amber-500/10 text-amber-300 border-amber-500/30",
        barColor: "bg-amber-500",
        progressWidth: "w-[60%]",
        stageText: "Under committee evaluation",
      };
    case "interview":
      return {
        label: "Interview",
        icon: Sparkles,
        className: "bg-cyan-500/10 text-cyan-300 border-cyan-500/30",
        barColor: "bg-cyan-400",
        progressWidth: "w-[80%]",
        stageText: "Interview phase active",
      };
    case "offer":
      return {
        label: "Offer Received",
        icon: Award,
        className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40 shadow-[0_0_15px_rgba(16,185,129,0.2)]",
        barColor: "bg-emerald-400",
        progressWidth: "w-[100%]",
        stageText: "Congratulations! Admission/Offer granted 🎉",
      };
    case "rejected":
      return {
        label: "Not Selected",
        icon: XCircle,
        className: "bg-rose-500/10 text-rose-300 border-rose-500/30",
        barColor: "bg-rose-500",
        progressWidth: "w-[100%]",
        stageText: "Application closed",
      };
    case "withdrawn":
      return {
        label: "Withdrawn",
        icon: RotateCcw,
        className: "bg-gray-500/10 text-gray-400 border-gray-500/30",
        barColor: "bg-gray-500",
        progressWidth: "w-[100%]",
        stageText: "Withdrawn by candidate",
      };
    default:
      return {
        label: status,
        icon: Clock,
        className: "bg-gray-500/10 text-gray-300 border-gray-500/20",
        barColor: "bg-gray-400",
        progressWidth: "w-[30%]",
        stageText: "Active",
      };
  }
}
