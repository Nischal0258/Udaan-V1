"use client";

import React, { useRef, useState } from "react";
import { motion, useScroll, useMotionValueEvent } from "framer-motion";
import { GraduationCap, Briefcase, Award, Users } from "lucide-react";

const content = [
  {
    title: "Global Universities",
    description: "Discover top-tier educational institutions across the US, UK, EU, and India. From Ivy League to specialized institutes, find the perfect match for your academic ambitions with our AI-driven matching system.",
    icon: <GraduationCap className="w-8 h-8 text-brand-400" />,
    image: "https://images.unsplash.com/photo-1541339907198-e08756dedf3f?q=80&w=2070&auto=format&fit=crop",
  },
  {
    title: "Professional Opportunities",
    description: "Connect directly with global employers. Access exclusive internships, entry-level positions, and professional programs designed to accelerate your career on an international scale.",
    icon: <Briefcase className="w-8 h-8 text-purple-400" />,
    image: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?q=80&w=2070&auto=format&fit=crop",
  },
  {
    title: "Scholarships & Funding",
    description: "Remove financial barriers to your success. Our platform automatically aggregates and matches you with millions of dollars in available scholarships, grants, and financial aid packages globally.",
    icon: <Award className="w-8 h-8 text-yellow-400" />,
    image: "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?q=80&w=2070&auto=format&fit=crop",
  },
  {
    title: "Community Network",
    description: "Join a thriving ecosystem of ambitious students, successful alumni, and industry mentors. Build relationships that last a lifetime and open doors across borders.",
    icon: <Users className="w-8 h-8 text-blue-400" />,
    image: "https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?q=80&w=2070&auto=format&fit=crop",
  },
];

export default function StickyFeatureScroll() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeCard, setActiveCard] = useState(0);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  // Calculate active card based on scroll progress
  useMotionValueEvent(scrollYProgress, "change", (latest: number) => {
    const cardsCount = content.length;
    // Divide progress into equal chunks
    const cardIndex = Math.min(
      Math.floor(latest * cardsCount),
      cardsCount - 1
    );
    if (cardIndex !== activeCard) {
      setActiveCard(cardIndex);
    }
  });

  return (
    <section className="bg-black py-20 px-6 relative" ref={containerRef}>
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row relative">
        
        {/* Left Column - Scrolling Text */}
        <div className="w-full md:w-1/2 py-[10vh] md:py-[20vh] pr-0 md:pr-12">
          <div className="mb-20">
            <h2 className="text-4xl md:text-5xl lg:text-6xl text-white font-medium tracking-tight mb-6 leading-tight">
              Everything you need to <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-400 to-purple-500">go global.</span>
            </h2>
            <p className="text-white/60 text-lg max-w-md">
              A comprehensive platform designed to bridge the gap between ambition and global reality.
            </p>
          </div>

          <div className="space-y-[30vh]">
            {content.map((item, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ margin: "-20% 0px -20% 0px", once: false }}
                transition={{ duration: 0.5 }}
                className="flex flex-col gap-4"
              >
                <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-2 shadow-[0_0_30px_rgba(255,255,255,0.05)]">
                  {item.icon}
                </div>
                <h3 className="text-3xl text-white font-medium tracking-tight">{item.title}</h3>
                <p className="text-white/60 text-lg leading-relaxed max-w-md">
                  {item.description}
                </p>
              </motion.div>
            ))}
          </div>
          {/* Spacer at the bottom to allow the last item to scroll up nicely */}
          <div className="h-[20vh]" />
        </div>

        {/* Right Column - Sticky Images */}
        <div className="hidden md:flex w-1/2 sticky top-0 h-screen items-center justify-center">
          <div className="relative w-full aspect-square md:aspect-[4/5] lg:aspect-square max-w-lg rounded-3xl overflow-hidden liquid-glass border border-white/10 p-2 shadow-2xl">
            <div className="w-full h-full rounded-2xl overflow-hidden relative bg-gray-900">
              {content.map((item, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, scale: 1.1 }}
                  animate={{ 
                    opacity: activeCard === index ? 1 : 0,
                    scale: activeCard === index ? 1 : 1.1,
                  }}
                  transition={{ duration: 0.6, ease: "easeInOut" }}
                  className="absolute inset-0 w-full h-full"
                  style={{ zIndex: activeCard === index ? 10 : 0 }}
                >
                  <img 
                    src={item.image} 
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                  {/* Subtle gradient overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                </motion.div>
              ))}
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
