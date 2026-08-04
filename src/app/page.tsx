"use client";

import React, { useState } from "react";
import { Instrument_Serif } from "next/font/google";
import { LogIn, Menu, X, ArrowRight, GraduationCap, Briefcase, Globe2, ShieldCheck, Building2, MapPin } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useLiquidGlass } from "@/hooks/use-liquid-glass";

const instrumentSerif = Instrument_Serif({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-instrument",
});

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const card1Ref = useLiquidGlass({ scale: -112, blur: 5 });
  const card2Ref = useLiquidGlass({ scale: -112, blur: 5 });
  const card3Ref = useLiquidGlass({ scale: -112, blur: 5 });
  const card4Ref = useLiquidGlass({ scale: -112, blur: 5 });
  const section1Ref = useLiquidGlass({ scale: -112, blur: 5 });
  const section2Ref = useLiquidGlass({ scale: -112, blur: 5 });
  const section3Ref = useLiquidGlass({ scale: -112, blur: 5 });

  return (
    <main className={cn(
      "relative w-full bg-black text-white",
      instrumentSerif.variable,
      "font-sans"
    )}>
      {/* Background Video (Fixed) */}
      <video
        autoPlay
        loop
        muted
        playsInline
        className="fixed inset-0 w-full h-full object-cover z-0"
      >
        <source src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260406_094145_4a271a6c-3869-4f1c-8aa7-aeb0cb227994.mp4" type="video/mp4" />
      </video>

      {/* Bottom Blur Overlay (Fixed) */}
      <div 
        className="fixed inset-0 z-[1] pointer-events-none backdrop-blur-xl"
        style={{
          WebkitMaskImage: "linear-gradient(to top, black 0%, transparent 45%)",
          maskImage: "linear-gradient(to top, black 0%, transparent 45%)"
        }}
      />

      {/* Fold 1: Hero Section */}
      <div className="relative z-10 min-h-screen flex flex-col w-full">
        {/* Navbar */}
        <nav className="flex items-center justify-between px-4 sm:px-6 md:px-12 py-4 md:py-6">
          {/* Logo */}
          <Link href="/"
            className="font-instrument h-8 md:h-10 text-2xl md:text-3xl tracking-wide animate-blur-fade-up flex items-center gap-3" 
            style={{ animationDelay: "0ms" }}
          >

            UDAAN
          </Link>

          {/* Desktop Links */}
          <div className="hidden lg:flex items-center gap-8">
            <Link href="/about" className="text-sm hover:text-gray-300 transition-colors animate-blur-fade-up" style={{ animationDelay: "100ms" }}>
              About
            </Link>
            <Link href="/opportunities" className="text-sm hover:text-gray-300 transition-colors animate-blur-fade-up" style={{ animationDelay: "150ms" }}>
              Global Opportunities
            </Link>
            <Link href="/domestic" className="text-sm hover:text-gray-300 transition-colors animate-blur-fade-up" style={{ animationDelay: "200ms" }}>
              Domestic (India)
            </Link>
            <Link href="/universities" className="text-sm hover:text-gray-300 transition-colors animate-blur-fade-up" style={{ animationDelay: "250ms" }}>
              Partners
            </Link>
          </div>

          {/* Desktop Buttons & Mobile Toggle */}
          <div className="flex items-center gap-4">
            <Link 
              href="/login" 
              className="hidden sm:flex items-center gap-2 px-4 md:px-6 py-2 rounded-full liquid-glass border border-white/10 text-sm font-medium animate-blur-fade-up hover:bg-white/20 transition-colors"
              style={{ animationDelay: "300ms" }}
            >
              <LogIn size={18} />
              Sign In
            </Link>
            <Link 
              href="/signup" 
              className="hidden sm:block px-4 md:px-6 py-2 rounded-full bg-white text-black text-sm font-medium animate-blur-fade-up hover:bg-gray-200 transition-colors"
              style={{ animationDelay: "350ms" }}
            >
              Get Started
            </Link>
            <button 
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden w-10 h-10 rounded-full liquid-glass border border-white/10 flex items-center justify-center animate-blur-fade-up"
              style={{ animationDelay: "350ms" }}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </nav>

        {/* Mobile Menu */}
        <div 
          className={cn(
            "absolute top-[72px] left-4 right-4 z-40 bg-gray-900/95 backdrop-blur-xl border-t border-b border-gray-800 shadow-2xl rounded-2xl p-4 transition-all duration-500 ease-out lg:hidden",
            mobileMenuOpen ? "translate-y-0 opacity-100" : "-translate-y-4 opacity-0 pointer-events-none"
          )}
        >
          <div className="flex flex-col gap-2">
            <Link href="/about" className="py-3 px-3 rounded-lg hover:bg-gray-800/50 transition-colors" onClick={() => setMobileMenuOpen(false)}>
              About
            </Link>
            <Link href="/opportunities" className="py-3 px-3 rounded-lg hover:bg-gray-800/50 transition-colors" onClick={() => setMobileMenuOpen(false)}>
              Global Opportunities
            </Link>
            <Link href="/domestic" className="py-3 px-3 rounded-lg hover:bg-gray-800/50 transition-colors" onClick={() => setMobileMenuOpen(false)}>
              Domestic (India)
            </Link>
            <Link href="/universities" className="py-3 px-3 rounded-lg hover:bg-gray-800/50 transition-colors" onClick={() => setMobileMenuOpen(false)}>
              Partners
            </Link>
            <div className="flex sm:hidden flex-col gap-2 mt-4 pt-4 border-t border-gray-800">
              <Link 
                href="/login" 
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-full liquid-glass text-sm font-medium border border-white/10"
                onClick={() => setMobileMenuOpen(false)}
              >
                <LogIn size={18} />
                Sign In
              </Link>
              <Link 
                href="/signup" 
                className="flex items-center justify-center px-4 py-3 rounded-full bg-white text-black text-sm font-medium"
                onClick={() => setMobileMenuOpen(false)}
              >
                Get Started
              </Link>
            </div>
          </div>
        </div>

        {/* Hero Content */}
        <div className="flex-1 flex flex-col justify-end px-4 sm:px-6 md:px-12 pb-8 md:pb-16 w-full max-w-[1600px] mx-auto pointer-events-none">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 w-full pointer-events-auto">
            <div className="flex-1 max-w-4xl">
              {/* Metadata Row */}
              <div 
                className="flex flex-wrap items-center gap-3 sm:gap-6 mb-6 md:mb-8 text-xs sm:text-sm animate-blur-fade-up"
                style={{ animationDelay: "300ms" }}
              >
                <div className="flex items-center gap-2">
                  <GraduationCap size={16} />
                  <span className="font-medium">500+ Universities</span>
                </div>
                <div className="flex items-center gap-2">
                  <Briefcase size={16} />
                  <span className="font-medium">10,000+ Opportunities</span>
                </div>
                <div className="flex items-center gap-2">
                  <Globe2 size={16} />
                  <span className="font-medium">India & Global</span>
                </div>
              </div>

              {/* Title */}
              <h1 
                className="font-instrument text-5xl sm:text-7xl md:text-8xl lg:text-[7rem] font-normal tracking-[-0.02em] leading-none mb-4 md:mb-6 animate-blur-fade-up"
                style={{ animationDelay: "400ms" }}
              >
                The Universal Opportunity.
              </h1>

              {/* Description */}
              <p 
                className="font-sans text-base sm:text-lg md:text-xl text-gray-300 mb-6 md:mb-12 max-w-2xl animate-blur-fade-up"
                style={{ animationDelay: "500ms" }}
              >
                Discover study, work, scholarship, and professional programs seamlessly—both at home in India and abroad.
              </p>

              {/* CTA Buttons */}
              <div className="flex flex-wrap gap-3 sm:gap-4">
                <Link 
                  href="/signup" 
                  className="flex items-center gap-2 bg-white text-black rounded-full font-medium px-6 sm:px-8 py-2.5 sm:py-3 hover:bg-gray-200 transition-colors animate-blur-fade-up"
                  style={{ animationDelay: "600ms" }}
                >
                  Sign Up Today
                  <ArrowRight size={18} className="text-black" />
                </Link>
                <Link 
                  href="/opportunities" 
                  className="flex items-center justify-center rounded-full font-medium liquid-glass border border-white/10 px-6 sm:px-8 py-2.5 sm:py-3 hover:bg-white/20 transition-colors animate-blur-fade-up"
                  style={{ animationDelay: "700ms" }}
                >
                  Explore Programs
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Scrolling Content Sections */}
      <div className="relative z-10 w-full max-w-[1600px] mx-auto px-4 sm:px-6 md:px-12 py-16 md:py-24 flex flex-col gap-16 md:gap-32">
        
        {/* Section 1: The Manifesto (About) */}
        <section ref={section1Ref} className="bg-white/10 backdrop-blur-3xl border border-white/10 rounded-[2rem] p-8 md:p-16 transition-transform duration-500 hover:-translate-y-1 liquid-glass shadow-2xl">
          <div className="max-w-4xl">
            <h2 className="font-instrument text-4xl md:text-6xl mb-6 tracking-tight text-white">
              The Journey Begins Here
            </h2>
            <p className="text-lg md:text-2xl text-gray-300 leading-relaxed font-light">
              We are on a mission to democratize both domestic and global opportunities for Indian students and professionals. By bridging the gap between ambition and access, we provide AI-driven mentorship, verified scholarships, and direct pathways to top-tier universities and companies worldwide.
            </p>
          </div>
        </section>

        {/* Section 2: Global & Domestic Opportunities (Bento Grid) */}
        <section>
          <h2 className="font-instrument text-4xl md:text-5xl mb-8 tracking-tight text-white">Explore Pathways</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div ref={card1Ref} className="bg-white/10 backdrop-blur-3xl border border-white/10 rounded-[2rem] p-8 hover:-translate-y-1 transition-transform duration-300 flex flex-col justify-between min-h-[300px] group lg:col-span-2 liquid-glass shadow-lg">
              <div>
                <Globe2 size={32} className="mb-6 text-white/80 group-hover:text-white transition-colors" />
                <h3 className="font-instrument text-3xl mb-3 text-white">Study Abroad</h3>
                <p className="text-gray-300">Unlock direct admissions, visa guidance, and comprehensive support for top global universities across the US, UK, Canada, and Europe.</p>
              </div>
              <Link href="/opportunities" className="mt-8 flex items-center gap-2 text-sm font-medium text-[#7dd3fc] hover:text-white transition-colors">
                Explore Global Universities <ArrowRight size={16} />
              </Link>
            </div>
            
            <div ref={card2Ref} className="bg-white/10 backdrop-blur-3xl border border-white/10 rounded-[2rem] p-8 hover:-translate-y-1 transition-transform duration-300 flex flex-col justify-between min-h-[300px] group liquid-glass shadow-lg">
              <div>
                <MapPin size={32} className="mb-6 text-white/80 group-hover:text-white transition-colors" />
                <h3 className="font-instrument text-3xl mb-3 text-white">Domestic Placements</h3>
                <p className="text-gray-300">Discover high-growth career opportunities right here in India. From fast-paced startups to Fortune 500 enterprises.</p>
              </div>
              <Link href="/domestic" className="mt-8 flex items-center gap-2 text-sm font-medium text-[#7dd3fc] hover:text-white transition-colors">
                View Indian Roles <ArrowRight size={16} />
              </Link>
            </div>

            <div ref={card3Ref} className="bg-white/10 backdrop-blur-3xl border border-white/10 rounded-[2rem] p-8 hover:-translate-y-1 transition-transform duration-300 flex flex-col justify-between min-h-[300px] group liquid-glass shadow-lg">
              <div>
                <GraduationCap size={32} className="mb-6 text-white/80 group-hover:text-white transition-colors" />
                <h3 className="font-instrument text-3xl mb-3 text-white">Global Scholarships</h3>
                <p className="text-gray-300">We match you with fully-funded and partial scholarships tailored to your academic profile and extracurricular achievements.</p>
              </div>
              <Link href="/opportunities" className="mt-8 flex items-center gap-2 text-sm font-medium text-[#7dd3fc] hover:text-white transition-colors">
                Find Scholarships <ArrowRight size={16} />
              </Link>
            </div>

            <div ref={card4Ref} className="bg-white/10 backdrop-blur-3xl border border-white/10 rounded-[2rem] p-8 hover:-translate-y-1 transition-transform duration-300 flex flex-col justify-between min-h-[300px] group lg:col-span-2 liquid-glass shadow-lg">
              <div>
                <Briefcase size={32} className="mb-6 text-white/80 group-hover:text-white transition-colors" />
                <h3 className="font-instrument text-3xl mb-3 text-white">Professional Programs</h3>
                <p className="text-gray-300">Upskill with industry-recognized certifications and professional courses co-created with top tech companies to make you globally competitive.</p>
              </div>
              <Link href="/opportunities" className="mt-8 flex items-center gap-2 text-sm font-medium text-[#7dd3fc] hover:text-white transition-colors">
                Browse Programs <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </section>

        {/* Section 3: Partner Institutions */}
        <section ref={section2Ref} className="bg-white/10 backdrop-blur-3xl border border-white/10 rounded-[2rem] p-8 md:p-16 text-center liquid-glass shadow-2xl">
          <h2 className="font-instrument text-3xl md:text-5xl mb-12 tracking-tight text-white">Trusted by Leading Institutions</h2>
          
          <div className="w-full overflow-hidden mb-16 opacity-80 relative flex items-center group">
            {/* Fade overlays for the edges */}
            <div className="absolute left-0 top-0 bottom-0 w-12 md:w-24 bg-gradient-to-r from-black/80 to-transparent z-10" />
            <div className="absolute right-0 top-0 bottom-0 w-12 md:w-24 bg-gradient-to-l from-black/80 to-transparent z-10" />
            
            <div className="flex w-max animate-marquee grayscale group-hover:grayscale-0 transition-all duration-700">
              {/* Duplicate the set of logos twice for seamless infinite scroll */}
              {[1, 2].map((set) => (
                <div key={set} className="flex gap-12 md:gap-20 px-6 md:px-10 items-center">
                  <div className="flex items-center gap-3"><Building2 size={28} className="text-white"/> <span className="text-xl font-bold tracking-wider text-white">HARVARD</span></div>
                  <div className="flex items-center gap-3"><Building2 size={28} className="text-white"/> <span className="text-xl font-bold tracking-wider text-white">STANFORD</span></div>
                  <div className="flex items-center gap-3"><Building2 size={28} className="text-white"/> <span className="text-xl font-bold tracking-wider text-white">MIT</span></div>
                  <div className="flex items-center gap-3"><Building2 size={28} className="text-white"/> <span className="text-xl font-bold tracking-wider text-white">IIM A</span></div>
                  <div className="flex items-center gap-3"><Building2 size={28} className="text-white"/> <span className="text-xl font-bold tracking-wider text-white">IIT B</span></div>
                  <div className="flex items-center gap-3"><Building2 size={28} className="text-white"/> <span className="text-xl font-bold tracking-wider text-white">OXFORD</span></div>
                  <div className="flex items-center gap-3"><Building2 size={28} className="text-white"/> <span className="text-xl font-bold tracking-wider text-white">CAMBRIDGE</span></div>
                  <div className="flex items-center gap-3"><Building2 size={28} className="text-white"/> <span className="text-xl font-bold tracking-wider text-white">YALE</span></div>
                </div>
              ))}
            </div>
          </div>

          <div className="inline-flex items-center gap-3 bg-white/10 px-6 py-3 rounded-full border border-white/20 shadow-inner">
            <ShieldCheck className="text-green-400" size={20} />
            <span className="text-sm font-medium text-gray-200">Secure Student Verification via DigiLocker</span>
          </div>
        </section>

        {/* Section 4: Final Call to Action */}
        <section ref={section3Ref} className="bg-white/10 backdrop-blur-3xl border border-white/10 rounded-[2rem] p-12 md:p-24 text-center flex flex-col items-center justify-center liquid-glass shadow-2xl">
          <h2 className="font-instrument text-5xl md:text-7xl mb-6 tracking-tight text-white">Start Your Journey Today</h2>
          <p className="text-gray-300 text-lg md:text-xl max-w-2xl mb-10">Join thousands of students and professionals who have successfully accelerated their careers with UDAAN.</p>
          <Link 
            href="/signup" 
            className="inline-flex items-center gap-2 bg-white text-black rounded-full font-medium px-8 py-4 text-lg hover:bg-gray-200 hover:scale-105 transition-all duration-300"
          >
            Sign Up Now
            <ArrowRight size={20} className="text-black" />
          </Link>
        </section>

      </div>
    </main>
  );
}
