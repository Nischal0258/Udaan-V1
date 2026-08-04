"use client";

import React, { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { 
  MapPin, Building2, GraduationCap, ArrowRight, Briefcase, Search, Globe2, 
  Filter, ChevronDown, CheckCircle2, X, Loader2, Sparkles, Copy, Check,
  Calendar, DollarSign, ExternalLink, BookOpen, Zap, Star
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useLiquidGlass } from "@/hooks/use-liquid-glass";

const fadeUpVariant = {
  hidden: { opacity: 0, y: 40 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: "easeOut" as const } }
};

const TYPE_CONFIG: Record<string, { icon: React.ReactNode; colorClass: string; gradFrom: string; borderClass: string; label: string }> = {
  scholarship: { icon: <GraduationCap size={26} strokeWidth={1.5} />, colorClass: "text-amber-300", gradFrom: "from-amber-500/25 via-orange-500/10 to-transparent", borderClass: "border-amber-500/25", label: "Scholarship" },
  work: { icon: <Briefcase size={26} strokeWidth={1.5} />, colorClass: "text-blue-300", gradFrom: "from-blue-500/25 via-cyan-500/10 to-transparent", borderClass: "border-blue-500/25", label: "Full-Time" },
  internship: { icon: <Zap size={26} strokeWidth={1.5} />, colorClass: "text-violet-300", gradFrom: "from-violet-500/25 via-purple-500/10 to-transparent", borderClass: "border-violet-500/25", label: "Internship" },
  "full-time": { icon: <Briefcase size={26} strokeWidth={1.5} />, colorClass: "text-blue-300", gradFrom: "from-blue-500/25 via-cyan-500/10 to-transparent", borderClass: "border-blue-500/25", label: "Full-Time" },
  study: { icon: <BookOpen size={26} strokeWidth={1.5} />, colorClass: "text-emerald-300", gradFrom: "from-emerald-500/25 via-teal-500/10 to-transparent", borderClass: "border-emerald-500/25", label: "Study" },
  research: { icon: <Star size={26} strokeWidth={1.5} />, colorClass: "text-rose-300", gradFrom: "from-rose-500/25 via-pink-500/10 to-transparent", borderClass: "border-rose-500/25", label: "Research" },
};
const DEFAULT_CFG = { icon: <Globe2 size={26} strokeWidth={1.5} />, colorClass: "text-gray-300", gradFrom: "from-white/10 to-transparent", borderClass: "border-white/10", label: "Opportunity" };
const getCfg = (type: string) => TYPE_CONFIG[type?.toLowerCase()] ?? { ...DEFAULT_CFG, label: type ?? "Opportunity" };

function formatCost(opp: any) {
  if (opp.tuition_or_cost_inr) return `\u20b9${opp.tuition_or_cost_inr.toLocaleString("en-IN")}`;
  return opp.cost_native ? `${opp.currency_native ?? ""} ${opp.cost_native}` : "Funded / Varies";
}

export default function OpportunitiesPage() {
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedOpp, setSelectedOpp] = useState<any>(null);
  const [showEmailComposer, setShowEmailComposer] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [opportunities, setOpportunities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);

  const filterRef = useLiquidGlass({ scale: -112, blur: 5 });
  const aiPanelRef = useLiquidGlass({ scale: -80, blur: 10 });

  useEffect(() => { setIsMounted(true); }, []);

  useEffect(() => {
    fetch("/api/opportunities?pageSize=50")
      .then(r => r.json())
      .then(j => { if (j.data) setOpportunities(j.data); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const toggleType = (type: string) => setSelectedTypes(p => p.includes(type) ? p.filter(t => t !== type) : [...p, type]);

  const filtered = useMemo(() => opportunities.filter(o => {
    const q = searchQuery.toLowerCase();
    return (o.title?.toLowerCase().includes(q) || o.host_organization?.toLowerCase().includes(q)) &&
      (selectedTypes.length === 0 || selectedTypes.includes(o.type));
  }), [opportunities, searchQuery, selectedTypes]);

  const handleSave = async (opp: any) => {
    setSaving(true);
    try {
      const r = await fetch("/api/applications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ opportunityId: opp.id, status: "saved" }) });
      if (r.ok) { setTimeout(() => setSelectedOpp(null), 400); }
      else { const e = await r.json(); alert(e.error || "Failed to save"); }
    } catch { alert("Network error."); } finally { setSaving(false); }
  };

  const typesAvailable = useMemo(() => Array.from(new Set(opportunities.map(o => o.type).filter(Boolean))), [opportunities]);
  const closeModal = () => { setSelectedOpp(null); setShowEmailComposer(false); };

  return (
    <div className="w-full h-full flex flex-col gap-6 relative overflow-hidden pb-10">
      {/* Gen-Z ambient background */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-32 -left-32 w-[500px] h-[500px] rounded-full bg-indigo-600/10 blur-[120px] animate-[pulse_8s_ease-in-out_infinite]" />
        <div className="absolute top-1/2 -right-40 w-[400px] h-[400px] rounded-full bg-violet-600/8 blur-[100px] animate-[pulse_10s_ease-in-out_infinite_2s]" />
        <div className="absolute -bottom-20 left-1/3 w-[350px] h-[350px] rounded-full bg-cyan-600/6 blur-[90px] animate-[pulse_12s_ease-in-out_infinite_4s]" />
      </div>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-2">
        <motion.div initial="hidden" animate="visible" variants={fadeUpVariant} className="relative z-20">
          <h1 className="font-sans font-extrabold text-4xl tracking-tight mb-2 text-white">Global Directory</h1>
          <p className="text-gray-400 text-sm md:text-base">Discover funded programs and top-tier roles worldwide.</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }} className="flex items-center gap-3 w-full md:w-auto relative z-30">
          <div className="relative flex-1 md:w-[300px]">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
            <input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search roles, companies..." className="w-full bg-white/5 border border-white/10 rounded-full py-2.5 pl-10 pr-4 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500/50 focus:bg-white/10 backdrop-blur-md transition-colors shadow-inner" />
          </div>
          <div className="relative">
            <button onClick={() => setFilterOpen(!filterOpen)} className={cn("flex items-center gap-2 px-5 py-2.5 rounded-full border text-sm font-semibold transition-all backdrop-blur-md shadow-sm", filterOpen || selectedTypes.length > 0 ? "bg-white text-black border-white" : "bg-white/5 border-white/10 text-white hover:bg-white/10")}>
              <Filter size={16} /><span>Filter</span>
              {selectedTypes.length > 0 && <span className="w-5 h-5 rounded-full bg-black text-white text-[10px] flex items-center justify-center font-bold">{selectedTypes.length}</span>}
              <ChevronDown size={14} className={cn("transition-transform", filterOpen && "rotate-180")} />
            </button>
            <AnimatePresence>
              {filterOpen && (
                <motion.div ref={filterRef} initial={{ opacity: 0, y: 10, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.95 }} className="absolute right-0 mt-3 w-64 p-5 rounded-2xl bg-[#0f172a]/90 backdrop-blur-2xl border border-white/15 shadow-2xl z-50 flex flex-col gap-4 liquid-glass">
                  <div>
                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2.5">Opportunity Type</h4>
                    <div className="flex flex-col gap-2">
                      {typesAvailable.map(type => (
                        <label key={type} className="flex items-center gap-3 text-sm text-gray-200 cursor-pointer hover:text-white transition-colors">
                          <input type="checkbox" checked={selectedTypes.includes(type)} onChange={() => toggleType(type)} className="rounded border-white/20 bg-black/40 text-blue-500 focus:ring-0 w-4 h-4" />
                          <span className="capitalize">{type}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  {selectedTypes.length > 0 && <button onClick={() => setSelectedTypes([])} className="text-xs text-blue-400 hover:text-blue-300 text-left font-medium pt-2 border-t border-white/10">Reset filters</button>}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="flex flex-col justify-center items-center h-64 w-full">
          <Loader2 className="w-8 h-8 text-blue-400 animate-spin mb-4" />
          <p className="text-gray-400 text-sm animate-pulse">Scanning global opportunities database...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col justify-center items-center h-64 border border-white/10 rounded-2xl bg-white/5 p-8 text-center">
          <p className="text-gray-400 text-base mb-2">No opportunities found.</p>
          <button onClick={() => { setSearchQuery(""); setSelectedTypes([]); }} className="text-sm font-semibold text-blue-400 hover:underline">Clear search & filters</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 relative z-10">
          {filtered.map((opp, idx) => {
            const c = getCfg(opp.type);
            return (
              <motion.div key={opp.id} initial="hidden" animate="visible" variants={fadeUpVariant} transition={{ delay: idx * 0.04 }} onClick={() => { setSelectedOpp(opp); setShowEmailComposer(false); }} className="group relative rounded-2xl bg-white/[0.04] border border-white/8 p-5 hover:bg-white/[0.07] hover:border-white/15 transition-all duration-300 flex flex-col justify-between cursor-pointer overflow-hidden shadow-md">
                <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" style={{ background: "linear-gradient(135deg, rgba(99,102,241,0.04) 0%, transparent 60%)" }} />
                <div>
                  <div className="flex justify-between items-start mb-4">
                    <div className={cn("w-11 h-11 rounded-xl bg-gradient-to-br flex items-center justify-center border shrink-0", c.gradFrom, c.borderClass, c.colorClass)}>{c.icon}</div>
                    <span className={cn("text-[10px] font-bold px-2.5 py-1 rounded-full border uppercase tracking-wider bg-white/[0.04]", c.colorClass, c.borderClass)}>{c.label}</span>
                  </div>
                  <h3 className="font-bold text-base text-white group-hover:text-blue-200 transition-colors line-clamp-2 mb-1.5 leading-snug">{opp.title}</h3>
                  <p className="text-sm text-gray-400 mb-3 line-clamp-1 flex items-center gap-1.5"><Building2 size={13} className="shrink-0 text-gray-500" />{opp.host_organization}</p>
                  <p className="text-xs text-gray-500 line-clamp-2 mb-5 leading-relaxed">{opp.description}</p>
                </div>
                <div className="border-t border-white/5 pt-4 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs text-gray-500"><MapPin size={12} className="shrink-0" /><span className="truncate max-w-[110px]">{opp.city ? `${opp.city}, ` : ""}{opp.country}</span></div>
                  <span className="text-xs font-bold text-blue-300">{formatCost(opp)}</span>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {isMounted && createPortal(
        <AnimatePresence>
          {selectedOpp && (() => {
            const cfg = getCfg(selectedOpp.type);
            const deadline = selectedOpp.deadline ? new Date(selectedOpp.deadline).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "Rolling Admission";
            return (
              <motion.div key="backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center" onClick={e => { if (e.target === e.currentTarget) closeModal(); }}>
                <div className="absolute inset-0 bg-black/60 backdrop-blur-2xl" />
                <motion.div key="shell" initial={{ opacity: 0, y: 64, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 64, scale: 0.97 }} transition={{ type: "spring", damping: 32, stiffness: 300 }}
                  className="relative w-full sm:max-w-[800px] max-h-[95vh] sm:max-h-[88vh] flex flex-col rounded-t-[2.5rem] sm:rounded-[2.5rem] overflow-hidden border border-white/[0.08]"
                  style={{ background: "linear-gradient(160deg, #1a2035 0%, #141928 100%)", boxShadow: "0 32px 100px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.08)" }}
                >
                  {/* Colored top stripe */}
                  <div className={cn("h-[3px] w-full shrink-0 bg-gradient-to-r", cfg.gradFrom.replace("to-transparent", "to-indigo-500/20"))} />

                  {/* Hero */}
                  <div className="px-7 sm:px-9 pt-7 pb-5 border-b border-white/[0.06] shrink-0">
                    <div className="flex items-start justify-between gap-4 mb-6">
                      <div className="flex items-start gap-4">
                        <div className={cn("w-[64px] h-[64px] rounded-2xl bg-gradient-to-br flex items-center justify-center border shrink-0", cfg.gradFrom, cfg.borderClass, cfg.colorClass, "shadow-[0_8px_32px_rgba(0,0,0,0.5)]")}>{cfg.icon}</div>
                        <div className="pt-0.5">
                          <span className={cn("inline-flex items-center text-[11px] font-bold px-3 py-1 rounded-full border mb-2", cfg.colorClass, cfg.borderClass, "bg-white/[0.04]")}>{cfg.label}</span>
                          <h2 className="text-[1.4rem] sm:text-[1.6rem] font-bold text-white leading-tight tracking-tight">{selectedOpp.title}</h2>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2">
                            <span className="flex items-center gap-1.5 text-sm font-semibold text-gray-300"><Building2 size={14} className="text-gray-500" />{selectedOpp.host_organization}</span>
                            <span className="text-gray-600 hidden sm:inline">�</span>
                            <span className="flex items-center gap-1 text-sm text-gray-400"><MapPin size={13} className="text-gray-500" />{selectedOpp.city ? `${selectedOpp.city}, ` : ""}{selectedOpp.country}</span>
                          </div>
                        </div>
                      </div>
                      <button onClick={closeModal} className="shrink-0 w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-all mt-1">
                        <X size={16} />
                      </button>
                    </div>

                    {/* Glassdoor-style stat pills */}
                    <div className="flex flex-wrap gap-2">
                      <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/8 hover:bg-white/[0.06] transition-colors">
                        <DollarSign size={16} className="text-emerald-400 shrink-0" />
                        <div>
                          <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider leading-none">Compensation</p>
                          <p className="text-sm font-bold text-white mt-0.5">{formatCost(selectedOpp)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/8 hover:bg-white/[0.06] transition-colors">
                        <Calendar size={16} className="text-amber-400 shrink-0" />
                        <div>
                          <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider leading-none">Deadline</p>
                          <p className="text-sm font-bold text-white mt-0.5">{deadline}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/8 hover:bg-white/[0.06] transition-colors">
                        <Globe2 size={16} className="text-blue-400 shrink-0" />
                        <div>
                          <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider leading-none">Location</p>
                          <p className="text-sm font-bold text-white mt-0.5">{selectedOpp.country}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Scrollable body */}
                  <div className="flex-1 overflow-y-auto overscroll-contain px-7 sm:px-9 py-7 space-y-8 custom-scrollbar">
                    {/* About */}
                    <section>
                      <h3 className="text-[15px] font-bold text-white mb-3 flex items-center gap-2.5 pb-2 border-b border-white/[0.06]">
                        <BookOpen size={18} className="text-gray-400" />
                        About this Program
                      </h3>
                      <p className="text-[15px] text-gray-300 leading-[1.9] font-normal">{selectedOpp.description}</p>
                    </section>

                    {/* Skills */}
                    {selectedOpp.tags && selectedOpp.tags.length > 0 && (
                      <section>
                        <h3 className="text-[15px] font-bold text-white mb-3 flex items-center gap-2.5 pb-2 border-b border-white/[0.06]">
                          <CheckCircle2 size={18} className="text-gray-400" />
                          Skills & Requirements
                        </h3>
                        <div className="flex flex-wrap gap-2">
                          {selectedOpp.tags.map((tag: string) => (
                            <span key={tag} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/[0.04] border border-white/8 text-[13px] font-medium text-gray-200 hover:bg-white/[0.07] hover:border-white/12 hover:text-white transition-all cursor-default">
                              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400/80 shrink-0" />
                              {tag.split("-").map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")}
                            </span>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* AI Composer */}
                    <AnimatePresence>
                      {showEmailComposer && (
                        <motion.section initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                          <div ref={aiPanelRef} className="rounded-2xl border border-indigo-500/20 p-5 sm:p-6 space-y-4 liquid-glass" style={{ background: "linear-gradient(135deg, rgba(49,46,129,0.2) 0%, rgba(76,29,149,0.12) 100%)" }}>
                            <div className="flex items-center justify-between">
                              <h4 className="text-sm font-bold text-indigo-200 flex items-center gap-2"><Sparkles size={16} className="text-indigo-400" />AI Application Draft</h4>
                              <button onClick={() => setShowEmailComposer(false)} className="text-xs text-gray-500 hover:text-white px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 transition-colors">Hide</button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[10px] text-gray-500 font-bold uppercase tracking-wider mb-1.5">To</label>
                                <input readOnly value={`admissions@${selectedOpp.host_organization.toLowerCase().replace(/[^a-z0-9]/g, "")}.org`} className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-gray-300 font-mono text-xs focus:outline-none" />
                              </div>
                              <div>
                                <label className="block text-[10px] text-gray-500 font-bold uppercase tracking-wider mb-1.5">Subject</label>
                                <input readOnly value={`Application: ${selectedOpp.title}`} className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs font-medium focus:outline-none" />
                              </div>
                            </div>
                            <div>
                              <label className="block text-[10px] text-gray-500 font-bold uppercase tracking-wider mb-1.5">Email Body</label>
                              <textarea readOnly rows={5} value={`Dear ${selectedOpp.host_organization} Team,\n\nI am writing to apply for the ${selectedOpp.title} opportunity. My background aligns with your requirements${selectedOpp.tags ? ` in ${selectedOpp.tags.slice(0, 3).join(", ")}` : ""}.\n\nMy verified credentials via UDAAN are ready for review.\n\nSincerely,\n[Your Name] \u00b7 UDAAN Verified Student`} className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-gray-300 font-mono text-xs leading-relaxed resize-none focus:outline-none custom-scrollbar" />
                            </div>
                            <div className="flex gap-2.5">
                              <button onClick={() => { const t = `Dear ${selectedOpp.host_organization} Team,\n\nI am applying for ${selectedOpp.title}.\n\nSincerely, [Your Name]`; navigator.clipboard.writeText(t); setCopiedEmail(true); setTimeout(() => setCopiedEmail(false), 2500); }} className="flex-1 py-2.5 px-4 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-200 font-semibold text-sm hover:bg-indigo-500/25 transition-all flex items-center justify-center gap-2">
                                {copiedEmail ? <Check size={15} className="text-emerald-400" /> : <Copy size={15} />}{copiedEmail ? "Copied!" : "Copy Draft"}
                              </button>
                              <a href={`mailto:admissions@${selectedOpp.host_organization.toLowerCase().replace(/[^a-z0-9]/g, "")}.org?subject=${encodeURIComponent("Application: " + selectedOpp.title)}`} target="_blank" rel="noreferrer" className="py-2.5 px-5 rounded-xl bg-white/8 hover:bg-white/12 border border-white/12 text-white font-semibold text-sm transition-all flex items-center gap-2">
                                <ExternalLink size={15} /> Open Email
                              </a>
                            </div>
                          </div>
                        </motion.section>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Footer */}
                  <div className="px-7 sm:px-9 py-4 border-t border-white/[0.06] bg-black/25 backdrop-blur-xl flex items-center justify-between gap-3 shrink-0">
                    <button
                      onClick={() => setShowEmailComposer(!showEmailComposer)}
                      className={cn("inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold border transition-all", showEmailComposer ? "bg-indigo-500/20 border-indigo-500/40 text-indigo-200" : "bg-white/5 border-white/10 text-gray-300 hover:bg-indigo-500/10 hover:border-indigo-500/25 hover:text-indigo-200")}
                    >
                      <Sparkles size={15} className={showEmailComposer ? "text-indigo-300" : "text-gray-400"} />
                      {showEmailComposer ? "Hide AI Draft" : "AI Draft Email"}
                    </button>
                    <button onClick={() => handleSave(selectedOpp)} disabled={saving} className="inline-flex items-center gap-2 px-7 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-sm font-bold transition-all shadow-[0_0_15px_rgba(99,102,241,0.2)] disabled:opacity-50 disabled:cursor-not-allowed">
                      {saving ? <><Loader2 size={16} className="animate-spin" /> Saving...</> : <>Save Application <ArrowRight size={16} /></>}
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            );
          })()}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}

