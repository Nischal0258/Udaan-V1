"use client";

import React, { useState } from "react";
import { GodRays } from "@paper-design/shaders-react";
import { Instrument_Serif } from "next/font/google";
import { LogIn, Menu, X } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { useLiquidGlass } from "@/hooks/use-liquid-glass";

const instrumentSerif = Instrument_Serif({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-instrument",
});

const fadeUpVariant = {
  hidden: { opacity: 0, y: 40 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: "easeOut" as const } }
};

export default function AboutPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  const missionRef = useLiquidGlass({ scale: -112, blur: 5 });
  const visionRef = useLiquidGlass({ scale: -112, blur: 5 });
  const whyRef = useLiquidGlass({ scale: -112, blur: 5 });
  const coreRef1 = useLiquidGlass({ scale: -112, blur: 5 });
  const coreRef2 = useLiquidGlass({ scale: -112, blur: 5 });
  const coreRef3 = useLiquidGlass({ scale: -112, blur: 5 });

  return (
    <main className={cn(
      "relative w-full min-h-screen flex flex-col bg-black text-white font-sans overflow-x-hidden",
      instrumentSerif.variable
    )}>
      {/* Animated Shader Background */}
      <GodRays className="fixed inset-0 z-0 opacity-90" />
      
      {/* Deep Overlay for reading - Increased opacity and blur for legibility */}
      <div className="fixed inset-0 z-[1] pointer-events-none bg-black/30 backdrop-blur-md" />

      {/* Top Navbar */}
      <div className="relative z-50">
        <nav className="flex items-center justify-between px-4 sm:px-6 md:px-12 py-4 md:py-6">
          <Link href="/" className="font-instrument h-8 md:h-10 text-2xl md:text-3xl tracking-wide flex items-center">
            UDAAN
          </Link>
          <div className="hidden lg:flex items-center gap-8">
            <Link href="/about" className="text-sm font-medium text-white border-b border-white pb-1">About</Link>
            <Link href="/opportunities" className="text-sm text-gray-400 hover:text-gray-300 transition-colors">Global Opportunities</Link>
            <Link href="/domestic" className="text-sm text-gray-400 hover:text-gray-300 transition-colors">Domestic (India)</Link>
            <Link href="/universities" className="text-sm text-gray-400 hover:text-gray-300 transition-colors">Partners</Link>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hidden sm:flex items-center gap-2 px-4 md:px-6 py-2 rounded-full bg-black/40 border border-white/10 backdrop-blur-lg text-sm font-medium hover:bg-white/20 transition-colors liquid-glass">
              <LogIn size={18} />
              Sign In
            </Link>
            <Link href="/signup" className="hidden sm:block px-4 md:px-6 py-2 rounded-full bg-white text-black text-sm font-medium hover:bg-gray-200 transition-colors">
              Get Started
            </Link>
            <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="lg:hidden w-10 h-10 rounded-full bg-black/40 border border-white/10 flex items-center justify-center liquid-glass">
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </nav>

        {/* Mobile Menu */}
        <div 
          className={cn(
            "absolute top-[72px] left-4 right-4 z-40 bg-gray-900/95 backdrop-blur-xl border-t border-b border-gray-800 shadow-2xl rounded-[2rem] p-4 transition-all duration-500 ease-out lg:hidden",
            mobileMenuOpen ? "translate-y-0 opacity-100" : "-translate-y-4 opacity-0 pointer-events-none"
          )}
        >
          <div className="flex flex-col gap-2">
            <Link href="/about" className="py-3 px-3 rounded-lg bg-gray-800/50 text-white font-medium" onClick={() => setMobileMenuOpen(false)}>About</Link>
            <Link href="/opportunities" className="py-3 px-3 rounded-lg text-gray-400 hover:bg-gray-800/50 hover:text-white transition-colors" onClick={() => setMobileMenuOpen(false)}>Global Opportunities</Link>
            <Link href="/domestic" className="py-3 px-3 rounded-lg text-gray-400 hover:bg-gray-800/50 hover:text-white transition-colors" onClick={() => setMobileMenuOpen(false)}>Domestic (India)</Link>
            <Link href="/universities" className="py-3 px-3 rounded-lg text-gray-400 hover:bg-gray-800/50 hover:text-white transition-colors" onClick={() => setMobileMenuOpen(false)}>Partners</Link>
            <div className="flex sm:hidden flex-col gap-2 mt-4 pt-4 border-t border-gray-800">
              <Link href="/login" className="flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-black/40 border border-white/10 text-sm font-medium text-white liquid-glass"><LogIn size={18} />Sign In</Link>
              <Link href="/signup" className="flex items-center justify-center px-4 py-3 rounded-full bg-white text-black text-sm font-medium">Get Started</Link>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 md:px-12 pt-20 pb-32 flex flex-col gap-24">
        
        {/* Header Section */}
        <motion.section 
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          variants={fadeUpVariant}
          className="text-center max-w-4xl mx-auto"
        >
          <h1 className="font-instrument text-5xl md:text-7xl lg:text-8xl tracking-tight mb-8">
            The UDAAN Manifesto
          </h1>
          <p className="text-xl md:text-2xl text-gray-200 font-light leading-relaxed">
            We believe that talent is equally distributed across the globe, but opportunity is not. UDAAN exists to bridge that gap.
          </p>
        </motion.section>

        {/* Mission & Vision Bento */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <motion.div 
            ref={missionRef}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={fadeUpVariant}
            className="bg-black/40 backdrop-blur-3xl border border-white/10 rounded-[2rem] p-8 md:p-12 liquid-glass shadow-2xl"
          >
            <h2 className="font-instrument text-4xl mb-6 text-white border-b border-white/10 pb-4 inline-block">Our Mission</h2>
            <p className="text-gray-300 leading-relaxed text-lg font-light">
              To democratize access to global education and career opportunities for Indian students. We decode the complex pathways to top universities, scholarships, and international careers, making them accessible to everyone regardless of their background or geography.
            </p>
          </motion.div>

          <motion.div 
            ref={visionRef}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={{ hidden: { opacity: 0, y: 40 }, visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: "easeOut" as const, delay: 0.2 } } }}
            className="bg-black/40 backdrop-blur-3xl border border-white/10 rounded-[2rem] p-8 md:p-12 liquid-glass shadow-2xl"
          >
            <h2 className="font-instrument text-4xl mb-6 text-white border-b border-white/10 pb-4 inline-block">Our Vision</h2>
            <p className="text-gray-300 leading-relaxed text-lg font-light">
              A world where every driven student has a clear, actionable roadmap to their dream institution or company. By aggregating authentic data and providing AI-driven guidance, we are building the definitive launchpad for the next generation of global leaders.
            </p>
          </motion.div>
        </section>

        {/* Core Values Section */}
        <section className="flex flex-col gap-8">
          <motion.div 
            initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUpVariant}
            className="text-center"
          >
            <h2 className="font-instrument text-4xl md:text-5xl mb-4">Our Core Values</h2>
            <p className="text-gray-400 text-lg">The principles that guide everything we build.</p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <motion.div ref={coreRef1} initial={{opacity:0, y:20}} whileInView={{opacity:1, y:0}} transition={{delay:0.1}} className="bg-black/40 backdrop-blur-2xl border border-white/10 rounded-2xl p-8 liquid-glass hover:-translate-y-1 transition-transform shadow-2xl">
              <h3 className="font-instrument text-3xl text-white mb-4">Transparency</h3>
              <p className="text-gray-400 leading-relaxed font-light">No hidden fees, no biased counselor networks. Just pure, unadulterated data on what it takes to succeed.</p>
            </motion.div>
            <motion.div ref={coreRef2} initial={{opacity:0, y:20}} whileInView={{opacity:1, y:0}} transition={{delay:0.2}} className="bg-black/40 backdrop-blur-2xl border border-white/10 rounded-2xl p-8 liquid-glass hover:-translate-y-1 transition-transform shadow-2xl">
              <h3 className="font-instrument text-3xl text-white mb-4">Empowerment</h3>
              <p className="text-gray-400 leading-relaxed font-light">We provide the tools, you provide the hustle. Our platform is designed to give you agency over your future.</p>
            </motion.div>
            <motion.div ref={coreRef3} initial={{opacity:0, y:20}} whileInView={{opacity:1, y:0}} transition={{delay:0.3}} className="bg-black/40 backdrop-blur-2xl border border-white/10 rounded-2xl p-8 liquid-glass hover:-translate-y-1 transition-transform shadow-2xl">
              <h3 className="font-instrument text-3xl text-white mb-4">Inclusivity</h3>
              <p className="text-gray-400 leading-relaxed font-light">Greatness comes from everywhere. We are actively bridging the gap for Tier 2 and Tier 3 city students in India.</p>
            </motion.div>
          </div>
        </section>

        {/* The Problem / Solution */}
        <motion.section 
          ref={whyRef}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          variants={fadeUpVariant}
          className="bg-black/40 backdrop-blur-3xl border border-white/10 rounded-[3rem] p-8 md:p-16 text-center liquid-glass shadow-2xl"
        >
          <h2 className="font-instrument text-4xl md:text-5xl mb-12">Why We Built UDAAN</h2>
          <div className="max-w-4xl mx-auto space-y-6 text-lg text-gray-200 leading-relaxed text-left font-light">
            <p>
              Navigating the landscape of higher education and international placements is overwhelmingly complex. Students spend hundreds of hours researching fragmented information across outdated forums, university websites, and agency portals.
            </p>
            <p>
              Worse, much of the guidance available is gatekept by expensive counselors or heavily biased towards institutions that pay the highest commissions. The truth about acceptance rates, financial aid, and actual career outcomes is often buried.
            </p>
            <p className="text-white font-medium text-xl mt-8 pt-8 border-t border-white/10 text-center tracking-wide leading-relaxed">
              UDAAN strips away the noise. We provide direct, transparent, and verified pathways to the world&apos;s best opportunities—both in India and abroad.
            </p>
          </div>
        </motion.section>

      </div>
    </main>
  );
}
