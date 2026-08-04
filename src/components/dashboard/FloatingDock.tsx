"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Home, Briefcase, FileText, User, FileDigit } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/dashboard", icon: Home, label: "Home" },
  { href: "/opportunities", icon: Briefcase, label: "Opportunities" },
  { href: "/documents", icon: FileText, label: "Documents" },
  { href: "/my-applications", icon: FileDigit, label: "Applications" },
  { href: "/me", icon: User, label: "Profile" },
];

export function FloatingDock() {
  const pathname = usePathname();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
      <motion.div 
        className="flex items-center gap-2 p-2 rounded-full bg-black/40 backdrop-blur-2xl border border-white/10 shadow-[0_0_40px_rgba(0,0,0,0.5)]"
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", damping: 20, stiffness: 200 }}
      >
        {items.map((item, index) => {
          // Exact match for dashboard, partial match for others (e.g. /me/settings should keep /me highlighted if we want, but let's stick to simple logic for now)
          const isActive = pathname === item.href || (pathname?.startsWith(item.href) && item.href !== "/dashboard");
          const isHovered = hoveredIndex === index;
          
          return (
            <Link
              key={item.href}
              href={item.href}
              className="relative group"
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex(null)}
            >
              <AnimatePresence>
                {isHovered && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, x: "-50%" }}
                    animate={{ opacity: 1, y: 0, x: "-50%" }}
                    exit={{ opacity: 0, y: 2, x: "-50%" }}
                    className="absolute -top-12 left-1/2 px-3 py-1.5 rounded-md bg-white/10 backdrop-blur-md border border-white/10 text-xs font-medium text-white whitespace-nowrap"
                  >
                    {item.label}
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.div
                className={cn(
                  "flex items-center justify-center rounded-full transition-colors duration-300",
                  isActive ? "bg-white text-black" : "text-white/70 hover:text-white hover:bg-white/10"
                )}
                animate={{
                  width: isHovered ? 56 : 48,
                  height: isHovered ? 56 : 48,
                }}
                transition={{ type: "spring", damping: 15, stiffness: 300 }}
              >
                <item.icon size={isHovered ? 24 : 20} className="transition-all duration-300" />
              </motion.div>
              
              {isActive && (
                <motion.div
                  layoutId="active-indicator"
                  className="absolute -bottom-1 left-1/2 w-1.5 h-1.5 rounded-full bg-white -translate-x-1/2"
                  transition={{ type: "spring", damping: 20, stiffness: 300 }}
                />
              )}
            </Link>
          );
        })}
      </motion.div>
    </div>
  );
}
