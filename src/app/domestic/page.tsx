"use client";

import React, { useState, useMemo } from "react";
import { MeshGradient } from "@paper-design/shaders-react";
import { Instrument_Serif } from "next/font/google";
import { LogIn, Menu, X, MapPin, Building2, GraduationCap, ArrowRight, Briefcase, Search, Filter, Globe2, ChevronDown } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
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

const DOMESTIC_OPPORTUNITIES = [
  {
    id: 1,
    type: "Scholarship",
    title: "Prime Minister's Research Fellows",
    organization: "Ministry of Education",
    location: "IITs, IISc, IISERs",
    stipend: "₹70,000 - ₹85,000 / month",
    deadline: "October 15, 2026",
    description: "Highly prestigious fellowship aimed at attracting the best talent into research. Includes a research grant of ₹2 Lakhs per year.",
    icon: <GraduationCap className="text-white" size={24} />,
    tags: ["Ph.D", "Research", "STEM"]
  },
  {
    id: 2,
    type: "Internship",
    title: "ISRO Student Internship",
    organization: "ISRO",
    location: "Bengaluru / Remote",
    stipend: "Unpaid / Project-based",
    deadline: "Rolling",
    description: "Work on cutting-edge space technology and satellite data analysis projects under the direct mentorship of senior ISRO scientists.",
    icon: <Globe2 className="text-white" size={24} />,
    tags: ["Aerospace", "Engineering", "Summer"]
  },
  {
    id: 3,
    type: "Full-Time",
    title: "TCS Digital Hiring 2026",
    organization: "Tata Consultancy Services",
    location: "Pan-India",
    stipend: "₹7.0 - 7.5 LPA",
    deadline: "Next Week",
    description: "Exclusive hiring for premium engineering talent to work on transformative digital technologies including AI, Cloud, and IoT.",
    icon: <Building2 className="text-white" size={24} />,
    tags: ["IT", "Software", "Fresher"]
  },
  {
    id: 4,
    type: "Fellowship",
    title: "IIM Ahmedabad FPM",
    organization: "IIM Ahmedabad",
    location: "Ahmedabad, Gujarat",
    stipend: "₹35,000+ / month",
    deadline: "August 30, 2026",
    description: "Fellow Programme in Management. Assist faculty in teaching and research while preparing for a Ph.D. program.",
    icon: <GraduationCap className="text-white" size={24} />,
    tags: ["Management", "Academic"]
  },
  {
    id: 5,
    type: "Full-Time",
    title: "Infosys Power Programmer",
    organization: "Infosys Limited",
    location: "Pune, Bengaluru, Hyderabad",
    stipend: "₹8.0 - 9.0 LPA",
    deadline: "September 10, 2026",
    description: "Specialized role for top coders to work on high-complexity software engineering problems and full-stack development.",
    icon: <Building2 className="text-white" size={24} />,
    tags: ["Software", "Coding", "Enterprise"]
  },
  {
    id: 6,
    type: "Scholarship",
    title: "Inspire Scholarship (SHE)",
    organization: "Dept. of Science & Technology",
    location: "Recognized Indian Universities",
    stipend: "₹80,000 / year",
    deadline: "November 30, 2026",
    description: "Financial assistance to students undertaking bachelor and master level education in natural and basic sciences.",
    icon: <GraduationCap className="text-white" size={24} />,
    tags: ["B.Sc", "M.Sc", "Basic Sciences"]
  },
  {
    id: 7,
    type: "Internship",
    title: "DRDO Research Internship",
    organization: "DRDO",
    location: "Delhi / Hyderabad",
    stipend: "₹15,000 / month",
    deadline: "January 15, 2027",
    description: "Internship program for engineering students to work on defense technologies, cybersecurity, and advanced materials.",
    icon: <Building2 className="text-white" size={24} />,
    tags: ["Defense", "Engineering"]
  },
  {
    id: 8,
    type: "Full-Time",
    title: "Reliance Jio Graduate Engineer",
    organization: "Reliance Industries",
    location: "Mumbai (Navi Mumbai)",
    stipend: "₹6.5 - 8.0 LPA",
    deadline: "March 1, 2027",
    description: "Join the core networks and 5G deployment teams. Requires strong fundamentals in CS or ECE.",
    icon: <Briefcase className="text-white" size={24} />,
    tags: ["Telecom", "New Grad"]
  },
  {
    id: 9,
    type: "Scholarship",
    title: "Aditya Birla Scholarship",
    organization: "Aditya Birla Group",
    location: "Top IITs, BITS, IIMs, Law",
    stipend: "Up to ₹3,00,000 / year",
    deadline: "September 15, 2026",
    description: "Merit-based scholarship covering a significant portion of tuition fees for students at premier institutes.",
    icon: <GraduationCap className="text-white" size={24} />,
    tags: ["Merit", "Undergraduate", "Law/MBA"]
  },
  {
    id: 10,
    type: "Internship",
    title: "BARC Orientation Course (OCES)",
    organization: "Bhabha Atomic Research Centre",
    location: "Mumbai",
    stipend: "₹55,000 / month",
    deadline: "February 28, 2027",
    description: "One-year orientation course for engineering graduates leading to a role as Scientific Officer.",
    icon: <Globe2 className="text-white" size={24} />,
    tags: ["Nuclear", "Research"]
  },
  {
    id: 11,
    type: "Full-Time",
    title: "Zomato Software Engineer (SDE I)",
    organization: "Zomato",
    location: "Gurugram",
    stipend: "₹18.0 - 24.0 LPA",
    deadline: "Rolling",
    description: "Work in a fast-paced environment building scalable backend services for food delivery and quick commerce.",
    icon: <Briefcase className="text-white" size={24} />,
    tags: ["Startup", "Backend"]
  },
  {
    id: 12,
    type: "Fellowship",
    title: "Teach For India Fellowship",
    organization: "Teach For India",
    location: "Multiple Cities",
    stipend: "₹23,000 / month",
    deadline: "December 15, 2026",
    description: "A 2-year full-time paid commitment to teach in under-resourced schools and become a leader in the education sector.",
    icon: <Globe2 className="text-white" size={24} />,
    tags: ["Social Impact", "Leadership"]
  }
];

function DomesticOpportunityCard({ opp, index }: { opp: any; index: number }) {
  const glassRef = useLiquidGlass({ scale: -112, blur: 5 });
  return (
    <motion.div 
      ref={glassRef}
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.5, delay: index * 0.05 }}
      layout
      className="bg-black/40 backdrop-blur-3xl border border-white/10 rounded-[2rem] p-6 hover:bg-black/60 transition-all duration-300 flex flex-col liquid-glass hover:-translate-y-1 shadow-2xl"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center shrink-0 border border-white/10 shadow-lg">
          {opp.icon}
        </div>
        <span className="text-xs font-medium px-3 py-1 bg-white/5 rounded-full border border-white/10 text-gray-100 shadow-sm">
          {opp.type}
        </span>
      </div>
      
      <h3 className="font-instrument text-2xl mb-1 text-white">{opp.title}</h3>
      <p className="text-sm font-medium mb-4 text-[#7dd3fc]">{opp.organization}</p>
      
      <div className="flex flex-col gap-2 mb-6">
        <div className="flex items-center gap-2 text-sm text-gray-200">
          <MapPin size={16} className="text-gray-400" />
          {opp.location}
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-200">
          <Briefcase size={16} className="text-gray-400" />
          {opp.stipend}
        </div>
      </div>

      <p className="text-sm text-gray-300 line-clamp-3 mb-6 flex-1 leading-relaxed">
        {opp.description}
      </p>

      <div className="flex flex-wrap gap-2 mb-6">
        {opp.tags.map((tag: string) => (
          <span key={tag} className="text-xs px-2 py-1 bg-white/5 rounded border border-white/10 text-gray-200">
            {tag}
          </span>
        ))}
      </div>

      <div className="flex items-center justify-between pt-4 border-t border-white/10 mt-auto">
        <span className="text-xs text-gray-400">
          Deadline: <strong className="text-white font-medium">{opp.deadline}</strong>
        </span>
        <Link href="/login" className="w-8 h-8 rounded-full bg-black/40 border border-white/10 liquid-glass flex items-center justify-center hover:bg-white/20 transition-colors">
          <ArrowRight size={16} className="text-white" />
        </Link>
      </div>
    </motion.div>
  );
}

export default function DomesticPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  
  // Filtering state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);

  const filterRef = useLiquidGlass({ scale: -112, blur: 5 });

  const toggleType = (type: string) => {
    setSelectedTypes(prev => 
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
  };

  const filteredOpportunities = useMemo(() => {
    return DOMESTIC_OPPORTUNITIES.filter(opp => {
      const matchesSearch = opp.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            opp.organization.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesType = selectedTypes.length === 0 || selectedTypes.includes(opp.type);
      return matchesSearch && matchesType;
    });
  }, [searchQuery, selectedTypes]);

  return (
    <main className={cn(
      "relative w-full min-h-screen flex flex-col bg-black text-white font-sans overflow-x-hidden",
      instrumentSerif.variable
    )}>
      {/* Animated Shader Background */}
      <MeshGradient className="fixed inset-0 z-0 opacity-80" />
      
      {/* Deep Overlay for reading */}
      <div className="fixed inset-0 z-[1] pointer-events-none bg-black/30 backdrop-blur-md" />

      {/* Top Navbar */}
      <div className="relative z-50">
        <nav className="flex items-center justify-between px-4 sm:px-6 md:px-12 py-4 md:py-6 border-b border-white/10">
          <Link href="/" className="font-instrument h-8 md:h-10 text-2xl md:text-3xl tracking-wide flex items-center gap-3">

            UDAAN
          </Link>
          <div className="hidden lg:flex items-center gap-8">
            <Link href="/about" className="text-sm text-gray-400 hover:text-gray-300 transition-colors">About</Link>
            <Link href="/opportunities" className="text-sm text-gray-400 hover:text-gray-300 transition-colors">Global Opportunities</Link>
            <Link href="/domestic" className="text-sm font-medium text-white border-b border-white pb-1">Domestic (India)</Link>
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
            "absolute top-[72px] left-4 right-4 z-40 bg-gray-900/95 backdrop-blur-xl border-t border-b border-gray-800 shadow-2xl rounded-2xl p-4 transition-all duration-500 ease-out lg:hidden",
            mobileMenuOpen ? "translate-y-0 opacity-100" : "-translate-y-4 opacity-0 pointer-events-none"
          )}
        >
          <div className="flex flex-col gap-2">
            <Link href="/about" className="py-3 px-3 rounded-lg hover:bg-gray-800/50 transition-colors text-gray-400 hover:text-white" onClick={() => setMobileMenuOpen(false)}>About</Link>
            <Link href="/opportunities" className="py-3 px-3 rounded-lg hover:bg-gray-800/50 transition-colors text-gray-400 hover:text-white" onClick={() => setMobileMenuOpen(false)}>Global Opportunities</Link>
            <Link href="/domestic" className="py-3 px-3 rounded-lg bg-gray-800/50 text-white font-medium" onClick={() => setMobileMenuOpen(false)}>Domestic (India)</Link>
            <Link href="/universities" className="py-3 px-3 rounded-lg hover:bg-gray-800/50 transition-colors text-gray-400 hover:text-white" onClick={() => setMobileMenuOpen(false)}>Partners</Link>
            <div className="flex sm:hidden flex-col gap-2 mt-4 pt-4 border-t border-gray-800">
              <Link href="/login" className="flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-black/40 border border-white/10 text-sm font-medium text-white liquid-glass"><LogIn size={18} />Sign In</Link>
              <Link href="/signup" className="flex items-center justify-center px-4 py-3 rounded-full bg-white text-black text-sm font-medium">Get Started</Link>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Dashboard */}
      <div className="relative z-10 w-full max-w-[1400px] mx-auto px-4 sm:px-6 md:px-12 py-12 flex flex-col gap-8 flex-1">
        
        {/* Dashboard Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-4">
          <motion.div initial="hidden" animate="visible" variants={fadeUpVariant} className="relative z-20">
            <h1 className="font-instrument text-4xl md:text-6xl tracking-tight mb-2">Domestic Opportunities</h1>
            <p className="text-gray-300 text-lg">Top tier placements, internships, and scholarships across India.</p>
          </motion.div>
          
          <motion.div 
            initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }}
            className="flex items-center gap-3 w-full md:w-auto relative z-30"
          >
            <div className="relative flex-1 md:w-[350px]">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
              <input 
                type="text" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search IITs, TCS, PMRF..." 
                className="w-full bg-black/40 border border-white/20 rounded-full py-3 pl-12 pr-4 text-sm text-white placeholder-gray-400 focus:outline-none focus:border-white/50 backdrop-blur-2xl transition-colors liquid-glass shadow-inner"
              />
            </div>
            
            <div className="relative">
              <button 
                onClick={() => setFilterOpen(!filterOpen)}
                className={cn(
                  "flex items-center gap-2 border rounded-full px-4 py-3 transition-colors backdrop-blur-2xl liquid-glass shrink-0",
                  filterOpen || selectedTypes.length > 0 
                    ? "bg-white/20 border-white/40 text-white" 
                    : "bg-white/5 border-white/10 text-gray-300 hover:bg-white/10"
                )}
              >
                <Filter size={18} />
                <span className="text-sm font-medium hidden sm:block">Filter</span>
                {selectedTypes.length > 0 && (
                  <span className="w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center text-[10px] font-bold text-white ml-1">
                    {selectedTypes.length}
                  </span>
                )}
                <ChevronDown size={14} className={cn("transition-transform", filterOpen && "rotate-180")} />
              </button>

              {/* Filter Dropdown */}
              <AnimatePresence>
                {filterOpen && (
                  <motion.div 
                    ref={filterRef}
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute right-0 top-full mt-3 w-64 bg-gray-900/90 backdrop-blur-3xl border border-white/10 rounded-2xl p-4 shadow-2xl liquid-glass z-50 origin-top-right"
                  >
                    <h4 className="text-sm font-medium text-white mb-3 px-1 border-b border-white/10 pb-2">Categories</h4>
                    <div className="flex flex-col gap-2">
                      <label className="flex items-center gap-3 text-sm text-gray-300 hover:text-white cursor-pointer group px-1 py-1">
                        <input type="checkbox" checked={selectedTypes.length === 0} onChange={() => setSelectedTypes([])} className="w-4 h-4 rounded border-gray-600 bg-white/10 checked:bg-blue-500 accent-blue-500" />
                        All
                      </label>
                      {["Scholarship", "Internship", "Full-Time", "Fellowship"].map(type => (
                        <label key={type} className="flex items-center gap-3 text-sm text-gray-300 hover:text-white cursor-pointer group px-1 py-1">
                          <input 
                            type="checkbox" 
                            checked={selectedTypes.includes(type)}
                            onChange={() => toggleType(type)}
                            className="w-4 h-4 rounded border-gray-600 bg-white/10 checked:bg-blue-500 accent-blue-500" 
                          />
                          {type}
                        </label>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>

        {/* Opportunity Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 relative z-10">
          <AnimatePresence>
            {filteredOpportunities.length > 0 ? (
              filteredOpportunities.map((opp, index) => (
                <DomesticOpportunityCard key={opp.id} opp={opp} index={index} />
              ))
            ) : (
              <motion.div 
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="col-span-full py-20 text-center text-gray-400 font-instrument text-2xl"
              >
                No domestic opportunities found matching your filters.
              </motion.div>
            )}
          </AnimatePresence>
        </div>

      </div>
    </main>
  );
}
