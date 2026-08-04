"use client";

import React, { useState, useMemo } from "react";
import { NeuroNoise } from "@paper-design/shaders-react";
import { Instrument_Serif } from "next/font/google";
import { LogIn, Menu, X, MapPin, ArrowRight, Search, Filter, ChevronDown } from "lucide-react";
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

const UNIVERSITIES = [
  {
    id: "mit",
    name: "Massachusetts Institute of Technology",
    location: "Cambridge, USA",
    globalRank: "#1",
    acceptanceRate: "4.8%",
    scholarships: "Need-Blind (Full Ride available)",
    image: "https://images.unsplash.com/photo-1555529733-0e67056058e1?q=80&w=1200&auto=format&fit=crop",
    tags: ["STEM", "Research", "Innovation"]
  },
  {
    id: "stanford",
    name: "Stanford University",
    location: "Stanford, USA",
    globalRank: "#2",
    acceptanceRate: "3.9%",
    scholarships: "Knight-Hennessy Scholars",
    image: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?q=80&w=1200&auto=format&fit=crop",
    tags: ["Business", "CS", "Entrepreneurship"]
  },
  {
    id: "oxford",
    name: "University of Oxford",
    location: "Oxford, UK",
    globalRank: "#3",
    acceptanceRate: "17.5%",
    scholarships: "Rhodes, Clarendon",
    image: "https://images.unsplash.com/photo-1544928147-79a2dbc1f389?q=80&w=1200&auto=format&fit=crop",
    tags: ["Humanities", "Sciences", "Historic"]
  },
  {
    id: "nus",
    name: "National University of Singapore",
    location: "Singapore",
    globalRank: "#8",
    acceptanceRate: "10-15%",
    scholarships: "ASEAN Undergraduate",
    image: "https://images.unsplash.com/photo-1542621334-a254cf47733d?q=80&w=1200&auto=format&fit=crop",
    tags: ["Research", "Asia-Pacific", "Tech"]
  },
  {
    id: "iitb",
    name: "Indian Institute of Technology Bombay",
    location: "Mumbai, India",
    globalRank: "#149",
    acceptanceRate: "1.2%",
    scholarships: "Institute Scholar, PMRF",
    image: "https://images.unsplash.com/photo-1562774053-701939374585?q=80&w=1200&auto=format&fit=crop",
    tags: ["Engineering", "Tech", "Startup Hub"]
  },
  {
    id: "iitd",
    name: "Indian Institute of Technology Delhi",
    location: "New Delhi, India",
    globalRank: "#197",
    acceptanceRate: "1.5%",
    scholarships: "Institute Merit-cum-Means",
    image: "https://images.unsplash.com/photo-1587825140708-dfaf72ae4b04?q=80&w=1200&auto=format&fit=crop",
    tags: ["Engineering", "Research", "Capital"]
  },
  {
    id: "iitm",
    name: "Indian Institute of Technology Madras",
    location: "Chennai, India",
    globalRank: "#285",
    acceptanceRate: "1.3%",
    scholarships: "HTRA, Merit Scholarships",
    image: "https://images.unsplash.com/photo-1596489311451-b0625442fb83?q=80&w=1200&auto=format&fit=crop",
    tags: ["NIRF #1", "Tech", "Innovation"]
  },
  {
    id: "iisc",
    name: "Indian Institute of Science (IISc)",
    location: "Bengaluru, India",
    globalRank: "#225",
    acceptanceRate: "0.8%",
    scholarships: "KVPY, Inspire",
    image: "https://images.unsplash.com/photo-1584285406721-36ba007849e7?q=80&w=1200&auto=format&fit=crop",
    tags: ["Pure Science", "Research #1"]
  },
  {
    id: "iima",
    name: "Indian Institute of Management Ahmedabad",
    location: "Ahmedabad, India",
    globalRank: "#1 (India, MBA)",
    acceptanceRate: "2.1%",
    scholarships: "Need-based, Aditya Birla",
    image: "https://images.unsplash.com/photo-1541339907198-e08756dedf3f?q=80&w=1200&auto=format&fit=crop",
    tags: ["MBA", "Management", "Finance"]
  },
  {
    id: "iimb",
    name: "Indian Institute of Management Bangalore",
    location: "Bengaluru, India",
    globalRank: "#2 (India, MBA)",
    acceptanceRate: "2.5%",
    scholarships: "Aditya Birla, Sir Ratan Tata",
    image: "https://images.unsplash.com/photo-1565034946487-077786996e27?q=80&w=1200&auto=format&fit=crop",
    tags: ["Business", "Strategy", "Tech City"]
  },
  {
    id: "bits",
    name: "BITS Pilani",
    location: "Pilani, India",
    globalRank: "Top Private",
    acceptanceRate: "1.9%",
    scholarships: "Merit-cum-Need, Inspire",
    image: "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?q=80&w=1200&auto=format&fit=crop",
    tags: ["Engineering", "0% Attendance", "Startup"]
  },
  {
    id: "nid",
    name: "National Institute of Design (NID)",
    location: "Ahmedabad, India",
    globalRank: "Top Design",
    acceptanceRate: "1.0%",
    scholarships: "Ford Foundation",
    image: "https://images.unsplash.com/photo-1513364776144-60967b0f800f?q=80&w=1200&auto=format&fit=crop",
    tags: ["Design", "Creative", "Product"]
  },
  {
    id: "nls",
    name: "National Law School of India Univ.",
    location: "Bengaluru, India",
    globalRank: "NIRF #1 Law",
    acceptanceRate: "1.1%",
    scholarships: "State Scholarships",
    image: "https://images.unsplash.com/photo-1564069114553-7215e1ff1890?q=80&w=1200&auto=format&fit=crop",
    tags: ["Law", "Jurisprudence", "Policy"]
  },
  {
    id: "aiims",
    name: "AIIMS New Delhi",
    location: "New Delhi, India",
    globalRank: "NIRF #1 Medical",
    acceptanceRate: "0.1%",
    scholarships: "Govt Funded",
    image: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?q=80&w=1200&auto=format&fit=crop",
    tags: ["Medical", "Healthcare", "Research"]
  }
];

function UniversityCard({ uni, index }: { uni: any; index: number }) {
  const glassRef = useLiquidGlass({ scale: -112, blur: 5 });
  return (
    <motion.div 
      ref={glassRef}
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.5, delay: index * 0.05 }}
      layout
      className="bg-black/40 backdrop-blur-3xl border border-white/10 rounded-[2rem] overflow-hidden hover:bg-black/60 transition-all duration-300 flex flex-col liquid-glass hover:-translate-y-1 shadow-2xl group"
    >
      {/* Image Header */}
      <div className="h-48 w-full relative overflow-hidden">
        <div className="absolute inset-0 bg-black/40 z-10 group-hover:bg-black/20 transition-colors" />
        <img src={uni.image} alt={uni.name} className="w-full h-full object-cover grayscale-[20%] group-hover:scale-105 transition-transform duration-700" />
        <div className="absolute top-4 right-4 z-20 bg-black/40 backdrop-blur-md border border-white/20 rounded-full px-3 py-1 text-xs font-medium text-white shadow-lg">
          Rank {uni.globalRank}
        </div>
      </div>

      <div className="p-6 flex flex-col flex-1">
        <h3 className="font-instrument text-2xl mb-1 text-white">{uni.name}</h3>
        <div className="flex items-center gap-2 text-sm text-gray-300 mb-6">
          <MapPin size={16} className="text-gray-400" />
          {uni.location}
        </div>
        
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="flex flex-col gap-1 p-3 rounded-xl bg-white/5 border border-white/10 shadow-inner">
            <span className="text-xs text-gray-400">Acceptance Rate</span>
            <span className="text-sm font-medium text-white">{uni.acceptanceRate}</span>
          </div>
          <div className="flex flex-col gap-1 p-3 rounded-xl bg-white/5 border border-white/10 shadow-inner">
            <span className="text-xs text-gray-400">Scholarships</span>
            <span className="text-sm font-medium text-[#7dd3fc] truncate" title={uni.scholarships}>{uni.scholarships}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          {uni.tags.map((tag: string) => (
            <span key={tag} className="text-xs px-2 py-1 bg-white/5 rounded border border-white/10 text-gray-200">
              {tag}
            </span>
          ))}
        </div>

        <div className="mt-auto pt-4 border-t border-white/10">
          <Link href="/login" className="w-full flex items-center justify-center gap-2 bg-black/40 hover:bg-white/20 border border-white/10 rounded-xl py-3 text-sm font-medium text-white transition-colors liquid-glass shadow-sm">
            View Details <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

export default function UniversitiesPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedRegions, setSelectedRegions] = useState<string[]>([]);
  const filterRef = useLiquidGlass({ scale: -112, blur: 5 });

  const toggleRegion = (region: string) => {
    setSelectedRegions(prev => 
      prev.includes(region) ? prev.filter(r => r !== region) : [...prev, region]
    );
  };

  const filteredUnis = useMemo(() => {
    return UNIVERSITIES.filter(uni => {
      const matchesSearch = uni.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            uni.location.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesRegion = selectedRegions.length === 0 || selectedRegions.some(r => uni.location.includes(r));
      return matchesSearch && matchesRegion;
    });
  }, [searchQuery, selectedRegions]);

  return (
    <main className={cn(
      "relative w-full min-h-screen flex flex-col bg-black text-white font-sans overflow-x-hidden",
      instrumentSerif.variable
    )}>
      {/* Animated Shader Background */}
      <NeuroNoise className="fixed inset-0 z-0 opacity-80" />
      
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
            <Link href="/domestic" className="text-sm text-gray-400 hover:text-gray-300 transition-colors">Domestic (India)</Link>
            <Link href="/universities" className="text-sm font-medium text-white border-b border-white pb-1">Partners</Link>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hidden sm:flex items-center gap-2 px-4 md:px-6 py-2 rounded-full liquid-glass bg-white/10 border border-white/10 text-sm font-medium hover:bg-white/20 transition-colors">
              <LogIn size={18} />
              Sign In
            </Link>
            <Link href="/signup" className="hidden sm:block px-4 md:px-6 py-2 rounded-full bg-white text-black text-sm font-medium hover:bg-gray-200 transition-colors">
              Get Started
            </Link>
            <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="lg:hidden w-10 h-10 rounded-full liquid-glass bg-white/10 border border-white/10 flex items-center justify-center">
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
            <Link href="/domestic" className="py-3 px-3 rounded-lg hover:bg-gray-800/50 transition-colors text-gray-400 hover:text-white" onClick={() => setMobileMenuOpen(false)}>Domestic (India)</Link>
            <Link href="/universities" className="py-3 px-3 rounded-lg bg-gray-800/50 text-white font-medium" onClick={() => setMobileMenuOpen(false)}>Partners</Link>
            <div className="flex sm:hidden flex-col gap-2 mt-4 pt-4 border-t border-gray-800">
              <Link href="/login" className="flex items-center justify-center gap-2 px-4 py-3 rounded-full liquid-glass bg-white/10 border border-white/10 text-sm font-medium text-white"><LogIn size={18} />Sign In</Link>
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
            <h1 className="font-instrument text-4xl md:text-6xl tracking-tight mb-2">Partner Institutions</h1>
            <p className="text-gray-300 text-lg">Top global and domestic universities in the UDAAN network.</p>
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
                placeholder="Search by name, region, or rank..." 
                className="w-full bg-black/40 border border-white/20 rounded-full py-3.5 pl-12 pr-4 text-sm text-white placeholder-gray-400 focus:outline-none focus:border-white/50 backdrop-blur-2xl transition-colors liquid-glass shadow-inner"
              />
            </div>
            
            <div className="relative">
              <button 
                onClick={() => setFilterOpen(!filterOpen)}
                className={cn(
                  "flex items-center gap-2 border rounded-full px-4 py-3 transition-colors backdrop-blur-2xl liquid-glass shrink-0",
                  filterOpen || selectedRegions.length > 0 
                    ? "bg-white/20 border-white/40 text-white" 
                    : "bg-white/5 border-white/10 text-gray-300 hover:bg-white/10"
                )}
              >
                <Filter size={18} />
                <span className="text-sm font-medium hidden sm:block">Filter</span>
                {selectedRegions.length > 0 && (
                  <span className="w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center text-[10px] font-bold text-white ml-1">
                    {selectedRegions.length}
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
                    <h4 className="text-sm font-medium text-white mb-3 px-1 border-b border-white/10 pb-2">Regions</h4>
                    <div className="flex flex-col gap-2">
                      <label className="flex items-center gap-3 text-sm text-gray-300 hover:text-white cursor-pointer group px-1 py-1">
                        <input type="checkbox" checked={selectedRegions.length === 0} onChange={() => setSelectedRegions([])} className="w-4 h-4 rounded border-gray-600 bg-white/10 checked:bg-blue-500 accent-blue-500" />
                        All
                      </label>
                      {["USA", "UK", "Singapore", "India"].map(region => (
                        <label key={region} className="flex items-center gap-3 text-sm text-gray-300 hover:text-white cursor-pointer group px-1 py-1">
                          <input 
                            type="checkbox" 
                            checked={selectedRegions.includes(region)}
                            onChange={() => toggleRegion(region)}
                            className="w-4 h-4 rounded border-gray-600 bg-white/10 checked:bg-blue-500 accent-blue-500" 
                          />
                          {region}
                        </label>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>

        {/* University Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 relative z-10">
          <AnimatePresence>
            {filteredUnis.length > 0 ? (
              filteredUnis.map((uni, index) => (
                <UniversityCard key={uni.id} uni={uni} index={index} />
              ))
            ) : (
              <motion.div 
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="col-span-full py-20 text-center text-gray-400 font-instrument text-2xl"
              >
                No institutions found matching your search.
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </main>
  );
}
