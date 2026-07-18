"use client";

import React, { useRef, useEffect } from "react";
import { ArrowRight, Globe } from "lucide-react";
import Link from "next/link";

export default function HeroSection() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let fadeOutFrame: number;
    let fadeInFrame: number;

    const fadeVideo = (targetOpacity: number, duration: number, callback?: () => void) => {
      const startOpacity = parseFloat(video.style.opacity || "0");
      const startTime = performance.now();

      const animate = (time: number) => {
        const elapsed = time - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Easing function for smoother fade
        const easeProgress = progress < 0.5 
          ? 2 * progress * progress 
          : 1 - Math.pow(-2 * progress + 2, 2) / 2;

        video.style.opacity = (startOpacity + (targetOpacity - startOpacity) * easeProgress).toString();

        if (progress < 1) {
          if (targetOpacity === 0) {
            fadeOutFrame = requestAnimationFrame(animate);
          } else {
            fadeInFrame = requestAnimationFrame(animate);
          }
        } else {
          if (callback) callback();
        }
      };

      if (targetOpacity === 0) {
        cancelAnimationFrame(fadeInFrame);
        fadeOutFrame = requestAnimationFrame(animate);
      } else {
        cancelAnimationFrame(fadeOutFrame);
        fadeInFrame = requestAnimationFrame(animate);
      }
    };

    const handleCanPlay = () => {
      video.play().catch(console.error);
      fadeVideo(1, 500);
    };

    const handleTimeUpdate = () => {
      // Fade out when 0.55s remaining
      if (video.duration - video.currentTime <= 0.55 && parseFloat(video.style.opacity || "1") > 0.5) {
        fadeVideo(0, 500);
      }
    };

    const handleEnded = () => {
      video.style.opacity = "0";
      setTimeout(() => {
        video.currentTime = 0;
        video.play().catch(console.error);
        fadeVideo(1, 500);
      }, 100);
    };

    video.addEventListener("canplay", handleCanPlay);
    video.addEventListener("timeupdate", handleTimeUpdate);
    video.addEventListener("ended", handleEnded);

    // Initial state
    video.style.opacity = "0";

    return () => {
      video.removeEventListener("canplay", handleCanPlay);
      video.removeEventListener("timeupdate", handleTimeUpdate);
      video.removeEventListener("ended", handleEnded);
      cancelAnimationFrame(fadeOutFrame);
      cancelAnimationFrame(fadeInFrame);
    };
  }, []);

  return (
    <section className="min-h-screen relative flex flex-col overflow-hidden bg-black">
      {/* Background Video */}
      <video
        ref={videoRef}
        src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260405_074625_a81f018a-956b-43fb-9aee-4d1508e30e6a.mp4"
        className="absolute inset-0 w-full h-full object-cover object-bottom transition-opacity"
        muted
        autoPlay
        playsInline
        preload="auto"
        style={{ opacity: 0 }}
      />

      {/* Navbar */}
      <div className="relative z-20 px-6 py-6">
        <nav className="liquid-glass rounded-full max-w-5xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center">
            <Link href="/" className="flex items-center gap-2 text-white hover:opacity-80 transition-opacity">
              <Globe className="w-6 h-6 text-white" />
              <span className="text-white font-semibold text-lg">UDAAN</span>
            </Link>
            
            <div className="hidden md:flex items-center gap-8 ml-8">
              <Link href="#features" className="text-white/80 hover:text-white text-sm font-medium transition-colors">Features</Link>
              <Link href="#pricing" className="text-white/80 hover:text-white text-sm font-medium transition-colors">Pricing</Link>
              <Link href="#about" className="text-white/80 hover:text-white text-sm font-medium transition-colors">About</Link>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <Link href="/signup" className="text-white text-sm font-medium hover:text-white/80 transition-colors hidden sm:block">
              Sign Up
            </Link>
            <Link href="/login" className="liquid-glass rounded-full px-6 py-2 text-white text-sm font-medium hover:bg-white/10 transition-colors">
              Login
            </Link>
          </div>
        </nav>
      </div>

      {/* Hero Content */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 py-12 text-center -translate-y-[20%]">
        <h1 className="text-7xl md:text-8xl lg:text-9xl text-white tracking-tight whitespace-nowrap mb-8" style={{ fontFamily: "'Instrument Serif', serif" }}>
          Know it then <em className="italic">all</em>.
        </h1>
        
        <form className="max-w-xl w-full liquid-glass rounded-full pl-6 pr-2 py-2 flex items-center gap-3 mb-6" onSubmit={(e) => e.preventDefault()}>
          <input 
            type="email" 
            placeholder="Enter your email" 
            className="flex-1 bg-transparent border-none text-white placeholder-white/50 focus:outline-none focus:ring-0 text-base"
            required
          />
          <button type="submit" className="bg-white rounded-full p-3 text-black hover:bg-gray-100 transition-colors flex-shrink-0">
            <ArrowRight className="w-5 h-5" />
          </button>
        </form>
        
        <p className="text-white/80 text-sm leading-relaxed px-4 max-w-lg mb-10">
          Stay updated with the latest news and insights. Subscribe to our newsletter today and never miss out on exciting updates.
        </p>
        
        <button className="liquid-glass rounded-full px-8 py-3 text-white text-sm font-medium hover:bg-white/5 transition-colors">
          Read Manifesto
        </button>
      </div>

      {/* Social Icons Footer */}
      <div className="relative z-10 flex justify-center gap-4 pb-12 mt-auto">
        <a href="#" className="liquid-glass rounded-full p-4 hover:bg-white/5 transition-colors text-white" aria-label="Instagram">
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
        </a>
        <a href="#" className="liquid-glass rounded-full p-4 hover:bg-white/5 transition-colors text-white" aria-label="Twitter">
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z"/></svg>
        </a>
        <a href="#" className="liquid-glass rounded-full p-4 hover:bg-white/5 transition-colors text-white" aria-label="Globe">
          <Globe className="w-5 h-5" />
        </a>
      </div>
    </section>
  );
}
