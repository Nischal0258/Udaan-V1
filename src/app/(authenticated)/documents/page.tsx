"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, X, ShieldCheck, FileText } from "lucide-react";
import {
  type DigilockerDocSummary,
  type DigilockerDocType,
} from "@/lib/schemas/digilocker";
import { useLiquidGlass } from "@/hooks/use-liquid-glass";
import { cn } from "@/lib/utils";

type Stage = "list" | "consent" | "fetching" | "error";

const SANDBOX_AVAILABLE: Array<{
  docUri: string;
  docType: DigilockerDocType;
  displayName: string;
  color: string;
}> = [
  {
    docUri: "in.gov.uidai-AADHAAR-DEMO-0000-0000",
    docType: "aadhaar",
    displayName: "Aadhaar Card",
    color: "from-blue-500/20 to-blue-900/40",
  },
  {
    docUri: "in.gov.incometax-PAN-DEMO-AAAA-0000A",
    docType: "pan",
    displayName: "PAN Card",
    color: "from-orange-500/20 to-orange-900/40",
  },
  {
    docUri: "in.gov.cbse-MARKSHEET-10TH-DEMO-0001",
    docType: "marksheet_10th",
    displayName: "10th Marksheet",
    color: "from-emerald-500/20 to-emerald-900/40",
  },
];

const POLICY_VERSION = "v1.0.0";

export default function DocumentsPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("list");
  const [documents, setDocuments] = useState<DigilockerDocSummary[]>([]);
  const [selected, setSelected] = useState<typeof SANDBOX_AVAILABLE[number] | null>(null);
  const [purpose, setPurpose] = useState("profile_verification");
  const [error, setError] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    (async () => {
      const r = await fetch("/api/auth/me");
      const json = (await r.json()) as { user?: { id: string } | null };
      if (!json.user) {
        router.replace("/login");
        return;
      }
      setSignedIn(true);
      setAuthChecked(true);
      await refresh();
    })().catch(() => {
      router.replace("/login");
    });
  }, [router]);

  async function refresh() {
    setError(null);
    try {
      const r = await fetch("/api/digilocker/documents");
      const json = (await r.json()) as { documents?: DigilockerDocSummary[]; error?: string };
      if (!r.ok) {
        setError(json.error ?? "Failed to load documents");
        return;
      }
      setDocuments(json.documents ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    }
  }

  function openConsent(doc: typeof SANDBOX_AVAILABLE[number]) {
    setSelected(doc);
    setStage("consent");
  }

  async function confirmFetch() {
    if (!selected) return;
    setStage("fetching");
    setError(null);
    try {
      const r = await fetch("/api/digilocker/fetch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          docUri: selected.docUri,
          docType: selected.docType,
          purpose,
          policyVersion: POLICY_VERSION,
        }),
      });
      const json = (await r.json()) as { error?: string };
      if (!r.ok) {
        setError(json.error ?? "Fetch failed");
        setStage("error");
        return;
      }
      setSelected(null);
      setStage("list");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
      setStage("error");
    }
  }

  async function revoke(id: string) {
    if (!window.confirm("Revoke this document? Your data will be deleted; the consent record is preserved.")) {
      return;
    }
    setError(null);
    try {
      const r = await fetch(`/api/digilocker/documents/${id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: "user revoked from /documents" }),
      });
      const json = (await r.json()) as { error?: string };
      if (!r.ok) {
        setError(json.error ?? "Revoke failed");
        return;
      }
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    }
  }

  if (!authChecked || !signedIn) {
    return (
      <div className="flex h-full w-full flex-col justify-center items-center">
        <p className="text-sm text-gray-400 animate-pulse">Checking your session...</p>
      </div>
    );
  }

  if ((stage === "consent" || stage === "fetching") && selected) {
    return (
      <div className="flex flex-col h-full max-w-2xl mx-auto py-12">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-[2rem] bg-black/40 backdrop-blur-3xl border border-white/10 p-8 shadow-2xl relative overflow-hidden"
        >
          <div className={`absolute inset-0 bg-gradient-to-br ${selected.color} opacity-20 pointer-events-none`} />
          
          <div className="relative z-10">
            <h1 className="font-sans font-extrabold text-3xl tracking-tight mb-2 text-white">
              Link {selected.displayName}
            </h1>
            <div className="mt-6 rounded-2xl border border-amber-500/20 bg-amber-500/10 p-5 text-sm text-amber-200">
              <p>
                You are about to allow <strong>UDAAN</strong> to fetch
                your <strong>{selected.displayName}</strong> from Digilocker and store a
                verified copy for the purpose of verifying your profile.
              </p>
              <p className="mt-3 text-amber-200/80">
                Your data is encrypted at rest, scoped to your account, and can be
                revoked at any time. Revocation deletes the stored document; the
                consent record itself is retained for legal proof of your decision.
              </p>
            </div>

            <label className="mt-8 block text-sm font-medium text-gray-300">
              Purpose
              <input
                type="text"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-4 text-sm text-white placeholder-gray-500 focus:border-white/30 focus:outline-none transition-colors backdrop-blur-xl shadow-inner"
                required
              />
            </label>

            {error && (
              <div className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
                {error}
              </div>
            )}

            <div className="mt-8 flex gap-4">
              <button
                onClick={confirmFetch}
                disabled={purpose.trim().length < 3 || stage === "fetching"}
                className="flex-1 rounded-full bg-white px-6 py-4 text-sm font-bold text-black hover:bg-gray-200 disabled:opacity-50 transition-colors shadow-lg shadow-white/10 flex items-center justify-center"
              >
                {stage === "fetching" ? "Linking..." : "Confirm and Link"}
              </button>
              <button
                onClick={() => {
                  setSelected(null);
                  setStage("list");
                }}
                className="rounded-full border border-white/10 bg-white/5 px-6 py-4 text-sm font-bold text-white hover:bg-white/10 transition-colors flex items-center justify-center aspect-square"
              >
                <X size={20} />
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full space-y-12">
      <header>
        <motion.h1 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-sans font-extrabold text-4xl md:text-5xl tracking-tight mb-2 text-white"
        >
          Digital Wallet
        </motion.h1>
        <motion.p 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-sm text-gray-400 max-w-xl"
        >
          Verified copies of your identity and academic documents, pulled securely from Digilocker.
        </motion.p>
      </header>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
          {error}
        </div>
      )}

      {/* Linked Documents Grid */}
      <section>
        <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
          <ShieldCheck size={20} className="text-green-400" />
          Active Documents
        </h2>
        
        {documents.length === 0 ? (
          <div className="w-full rounded-[2rem] border border-white/10 bg-black/40 backdrop-blur-3xl p-12 text-center shadow-2xl">
            <div className="w-16 h-16 mx-auto bg-white/5 rounded-full flex items-center justify-center border border-white/10 mb-4">
              <FileText size={24} className="text-gray-400" />
            </div>
            <p className="text-gray-400 text-sm">Your digital wallet is currently empty.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <AnimatePresence>
              {documents.map((d, index) => {
                const config = SANDBOX_AVAILABLE.find(s => s.docType === d.docType) || SANDBOX_AVAILABLE[0];
                return (
                  <WalletCard 
                    key={d.id} 
                    doc={d} 
                    config={config} 
                    onRevoke={() => revoke(d.id)} 
                    index={index}
                  />
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </section>

      {/* Available to Link */}
      <section className="pt-8 border-t border-white/10">
        <h2 className="text-lg font-bold text-white mb-2">Available to link</h2>
        <p className="text-xs text-gray-500 mb-6">
          Dev sandbox: only the synthetic documents below are available.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {SANDBOX_AVAILABLE.map((doc, i) => (
            <motion.button
              key={doc.docUri}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 + 0.3 }}
              onClick={() => openConsent(doc)}
              className="w-full rounded-[1.5rem] border border-white/10 bg-white/5 p-5 text-left hover:bg-white/10 hover:border-white/20 transition-all flex items-center justify-between group backdrop-blur-xl shadow-lg"
            >
              <div>
                <p className="font-bold text-white group-hover:text-blue-400 transition-colors">{doc.displayName}</p>
                <p className="mt-1 text-xs text-gray-500 font-mono truncate max-w-[200px]">{doc.docUri}</p>
              </div>
              <div className="w-8 h-8 rounded-full bg-black/40 border border-white/10 flex items-center justify-center group-hover:bg-blue-500/20 group-hover:border-blue-500/50 transition-colors">
                <Plus size={16} className="text-gray-400 group-hover:text-blue-400 transition-colors" />
              </div>
            </motion.button>
          ))}
        </div>
      </section>
    </div>
  );
}

function WalletCard({ doc, config, onRevoke, index }: { doc: DigilockerDocSummary, config: typeof SANDBOX_AVAILABLE[0], onRevoke: () => void, index: number }) {
  const glassRef = useLiquidGlass({ scale: -112, blur: 5 });
  
  return (
    <motion.div
      ref={glassRef}
      initial={{ opacity: 0, scale: 0.95, rotateX: 10 }}
      animate={{ opacity: 1, scale: 1, rotateX: 0 }}
      exit={{ opacity: 0, scale: 0.9, rotateX: -10 }}
      transition={{ duration: 0.6, delay: index * 0.1, type: "spring", damping: 20 }}
      whileHover={{ y: -8, rotateY: 2, scale: 1.02 }}
      className="relative rounded-[2rem] overflow-hidden group perspective-1000 shadow-2xl"
    >
      <div className={cn("absolute inset-0 bg-gradient-to-br opacity-80 pointer-events-none transition-opacity duration-500 group-hover:opacity-100", config.color)} />
      <div className="absolute inset-0 bg-black/40 backdrop-blur-xl pointer-events-none" />
      <div className="absolute inset-0 border border-white/10 rounded-[2rem] pointer-events-none" />
      <div className="absolute inset-0 border-[0.5px] border-white/20 rounded-[2rem] opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none mix-blend-overlay" />
      
      <div className="relative z-10 p-6 h-48 flex flex-col justify-between">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h3 className="font-bold text-white text-lg tracking-tight">
              {config.displayName}
            </h3>
            {doc.redacted.name && (
              <p className="text-xs font-medium text-white/70 uppercase tracking-wider mt-1">{doc.redacted.name}</p>
            )}
          </div>
          <div className="w-10 h-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
            <ShieldCheck size={18} className="text-white" />
          </div>
        </div>

        <div>
          {doc.redacted.maskedId && (
            <p className="text-lg font-mono text-white/90 tracking-widest mb-3 drop-shadow-md">
              {doc.redacted.maskedId}
            </p>
          )}
          <div className="flex items-end justify-between">
            <p className="text-[10px] text-white/50 uppercase tracking-widest">
              Fetched {new Date(doc.fetchedAt).toLocaleDateString()}
            </p>
            <button
              onClick={onRevoke}
              className="text-[10px] font-bold uppercase tracking-wider text-red-300 hover:text-red-200 transition-colors bg-red-500/20 px-3 py-1.5 rounded-full opacity-0 group-hover:opacity-100 transform translate-y-2 group-hover:translate-y-0 duration-300"
            >
              Revoke
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

