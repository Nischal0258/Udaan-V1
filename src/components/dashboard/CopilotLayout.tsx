"use client";

import React, { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { CopilotAgent } from "./CopilotAgent";
import { FloatingDock } from "./FloatingDock";

interface CopilotLayoutProps {
  children: ReactNode;
}

export function CopilotLayout({ children }: CopilotLayoutProps) {
  const pathname = usePathname();
  // We consider /dashboard as the "home" state where AI is centered.
  const isHome = pathname === "/dashboard";

  return (
    <div className="relative flex h-screen w-full overflow-hidden bg-black text-white font-sans">
      {/* Cinematic Video Background */}
      <video
        autoPlay
        loop
        muted
        playsInline
        className="absolute inset-0 w-full h-full object-cover z-0"
      >
        <source src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260406_094145_4a271a6c-3869-4f1c-8aa7-aeb0cb227994.mp4" type="video/mp4" />
      </video>

      {/* Global Dark Blur Overlay: Muted but visible video, Gen Z cinematic vibe */}
      <div 
        className="absolute inset-0 z-0 pointer-events-none bg-gradient-to-br from-[#020617]/70 via-[#0f172a]/60 to-[#1e1b4b]/70 backdrop-blur-[6px] shadow-[inset_0_0_100px_rgba(0,0,0,0.8)]"
      />
      {/* Film Grain Noise for extra Gen Z texture - Optimized for performance (removed mix-blend-overlay) */}
      <div 
        className="absolute inset-0 z-0 pointer-events-none opacity-[0.03]"
        style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")` }}
      />

      <div className="relative z-10 flex w-full h-full p-4 sm:p-8 pb-32">
        {/* The Layout Container */}
        <motion.div 
          className="flex w-full max-w-[1800px] mx-auto h-full gap-6 lg:gap-8"
          initial={false}
          animate={{
            justifyContent: isHome ? "center" : "flex-start",
          }}
          transition={{ type: "spring", damping: 25, stiffness: 120 }}
        >
          {/* AI Agent (Left side or Centered) */}
          <motion.div
            className="h-full flex-shrink-0"
            initial={false}
            animate={{
              width: "400px",
              maxWidth: "400px",
            }}
            transition={{ type: "spring", damping: 25, stiffness: 120 }}
          >
            <CopilotAgent isHome={isHome} />
          </motion.div>

          {/* Right Canvas (Page Content) */}
          <AnimatePresence mode="wait">
              <motion.div
                key={pathname}
                initial={{ opacity: 0, x: 20, scale: 0.98 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 20, scale: 0.98 }}
                transition={{ type: "spring", damping: 25, stiffness: 120 }}
                className="flex-1 h-full overflow-hidden"
              >
                <div className="h-full w-full rounded-[2rem] bg-white/5 backdrop-blur-3xl border border-white/10 shadow-2xl overflow-y-auto custom-scrollbar relative">
                  <div className="p-6 sm:p-8 pb-32 sm:pb-36">
                    {children}
                  </div>
                </div>
              </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>

      <FloatingDock />
    </div>
  );
}
