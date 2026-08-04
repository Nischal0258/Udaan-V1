"use client";

import React, { useRef } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Globe } from "lucide-react";
import Link from "next/link";

const textRevealVariants = {
  hidden: { opacity: 0, filter: "blur(10px)", y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    filter: "blur(0px)",
    y: 0,
    transition: {
      duration: 0.8,
      delay: i * 0.1,
      ease: [0.2, 0.65, 0.3, 0.9] as const,
    },
  }),
};

export default function MagicHero() {
  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <section 
      ref={containerRef}
      className="relative min-h-screen flex flex-col overflow-hidden bg-black selection:bg-brand-500/30"
    >
      {/* Animated Gradient Meshes / Blobs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] rounded-full bg-brand-600/20 blur-[120px] mix-blend-screen animate-blob-bounce" />
        <div className="absolute top-[20%] -right-[10%] w-[40%] h-[60%] rounded-full bg-purple-600/20 blur-[120px] mix-blend-screen animate-blob-bounce" style={{ animationDelay: "2s" }} />
        <div className="absolute -bottom-[20%] left-[20%] w-[60%] h-[50%] rounded-full bg-blue-600/20 blur-[120px] mix-blend-screen animate-blob-bounce" style={{ animationDelay: "4s" }} />
      </div>

      {/* Grid Pattern Overlay */}
      <div 
        className="absolute inset-0 bg-[url('https://res.cloudinary.com/dzl9yxixg/image/upload/v1714493729/grid_1_qxzq3a.svg')] bg-center [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_100%)] opacity-30 pointer-events-none"
      />

      {/* Navbar */}
      <div className="relative z-20 px-6 py-6 w-full max-w-7xl mx-auto">
        <nav className="liquid-glass rounded-full px-6 py-3 flex items-center justify-between border border-white/10 shadow-[0_4px_30px_rgba(0,0,0,0.1)]">
          <div className="flex items-center">
            <Link href="/" className="flex items-center gap-2 text-white hover:opacity-80 transition-opacity">
              <Globe className="w-5 h-5 text-white" />
              <span className="text-white font-semibold tracking-wide">UDAAN</span>
            </Link>
          </div>
          
          <div className="flex items-center gap-4">
            <Link href="/signup" className="text-white/80 text-sm font-medium hover:text-white transition-colors hidden sm:block">
              Sign Up
            </Link>
            <Link href="/login" className="group relative rounded-full px-6 py-2 text-white text-sm font-medium bg-white/5 hover:bg-white/10 transition-all border border-white/10 overflow-hidden">
              <span className="relative z-10">Login</span>
              {/* Hover Glow Effect */}
              <div className="absolute inset-0 bg-gradient-to-r from-brand-500/0 via-brand-500/30 to-brand-500/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000 ease-in-out" />
            </Link>
          </div>
        </nav>
      </div>

      {/* Main Hero Content */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 py-12 text-center -translate-y-[5%]">
        
        {/* Floating Badge */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="mb-8 cursor-pointer"
        >
          <div className="liquid-glass rounded-full px-4 py-1.5 border border-white/10 flex items-center gap-2 hover:bg-white/5 transition-colors">
            <span className="flex h-2 w-2 rounded-full bg-brand-500 animate-glow-pulse" />
            <span className="text-white/80 text-xs font-medium tracking-wide uppercase">Introducing the Future of Work</span>
          </div>
        </motion.div>

        {/* Title */}
        <div className="max-w-5xl mx-auto mb-8">
          <h1 className="text-6xl md:text-8xl lg:text-9xl text-transparent bg-clip-text bg-gradient-to-b from-white to-white/60 tracking-tight font-medium leading-[1.1]">
            <motion.span custom={0} variants={textRevealVariants} initial="hidden" animate="visible" className="inline-block">Discover</motion.span>{" "}
            <motion.span custom={1} variants={textRevealVariants} initial="hidden" animate="visible" className="inline-block text-brand-400 italic" style={{ fontFamily: "'Instrument Serif', serif" }}>Limitless</motion.span>
            <br />
            <motion.span custom={2} variants={textRevealVariants} initial="hidden" animate="visible" className="inline-block">Possibilities.</motion.span>
          </h1>
        </div>

        {/* Subtitle */}
        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="text-white/60 text-lg md:text-xl leading-relaxed max-w-2xl mx-auto mb-12 font-light"
        >
          Study, work, scholarship, and professional programs across India, US, UK, and EU. Your journey to global excellence starts right here.
        </motion.p>

        {/* Magic Button CTA */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.6 }}
        >
          <Link href="/signup" className="group relative inline-flex items-center justify-center gap-2 rounded-full bg-white text-black px-8 py-4 font-medium text-lg hover:scale-105 transition-all duration-300 shadow-[0_0_40px_rgba(255,255,255,0.2)] hover:shadow-[0_0_60px_rgba(255,255,255,0.4)]">
            <span>Explore Opportunities</span>
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            
            {/* Shimmer effect */}
            <div className="absolute inset-0 rounded-full overflow-hidden">
               <div className="absolute inset-0 w-[200%] bg-gradient-to-r from-transparent via-black/10 to-transparent animate-text-shimmer" />
            </div>
          </Link>
        </motion.div>
      </div>
      
      {/* Scroll Indicator */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1, delay: 1.5 }}
        className="absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-white/40"
      >
        <span className="text-xs uppercase tracking-widest font-medium">Scroll to explore</span>
        <div className="w-[1px] h-12 bg-gradient-to-b from-white/40 to-transparent rounded-full animate-pulse" />
      </motion.div>
    </section>
  );
}
