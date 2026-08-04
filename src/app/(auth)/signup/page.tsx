"use client";

import React, { useState } from "react";
import { MeshGradient } from "@paper-design/shaders-react";
import { motion } from "framer-motion";
import Link from "next/link";
import { ArrowRight, UserPlus, Briefcase, Globe } from "lucide-react";
import { useLiquidGlass } from "@/hooks/use-liquid-glass";
import { createClient } from "@/utils/supabase/client";

export default function SignupPage() {
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const glassRef = useLiquidGlass({ scale: -112, blur: 5 });
  
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  const supabase = createClient();

  const handleOAuthLogin = async (provider: 'google' | 'linkedin_oidc') => {
    await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/api/auth/callback`,
      },
    });
  };

  const handleCredentialsSignup = async () => {
    // Mock signup for now
    window.location.href = "/dashboard";
  };

  return (
    <main className="relative w-full min-h-screen flex items-center justify-center text-white overflow-hidden bg-black font-sans">
      {/* Animated Shader Background */}
      <MeshGradient className="fixed inset-0 z-0 opacity-80" />
      
      {/* Subtle darkening overlay for readability */}
      <div className="fixed inset-0 z-[1] pointer-events-none bg-black/20 backdrop-blur-[2px]" />

      <motion.div 
        ref={glassRef}
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="relative z-10 w-full max-w-md p-8 sm:p-12 mx-4 bg-white/5 backdrop-blur-2xl border border-white/10 rounded-[2rem] shadow-2xl flex flex-col liquid-glass"
      >
        <div className="flex flex-col items-center justify-center mb-8">
          <div className="font-instrument text-4xl tracking-wide">UDAAN</div>
        </div>

        <h2 className="text-2xl font-medium text-center mb-2">Create Account</h2>
        <p className="text-gray-400 text-center mb-8 text-sm">Join thousands of students building their global future.</p>

        {/* OAuth Buttons */}
        <div className="flex flex-col gap-3 mb-6">
          <button 
            onClick={() => handleOAuthLogin('google')}
            className="w-full flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white font-medium py-3 rounded-xl transition-colors border border-white/10"
          >
            <Globe size={18} /> Sign up with Google
          </button>
          <button 
            onClick={() => handleOAuthLogin('linkedin_oidc')}
            className="w-full flex items-center justify-center gap-2 bg-[#0077b5]/80 hover:bg-[#0077b5] text-white font-medium py-3 rounded-xl transition-colors border border-white/10"
          >
            <Briefcase size={18} /> Sign up with LinkedIn
          </button>
        </div>

        <div className="flex items-center gap-4 mb-6">
          <div className="h-px bg-white/10 flex-1"></div>
          <span className="text-xs text-gray-500 uppercase tracking-widest">or</span>
          <div className="h-px bg-white/10 flex-1"></div>
        </div>

        {step === "phone" ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-4">
            <div className="flex gap-4">
              <div className="flex-1">
                <label className="text-xs text-gray-400 mb-1 block">First Name</label>
                <input 
                  type="text" 
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="John"
                  className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-white/30 transition-colors backdrop-blur-md"
                />
              </div>
              <div className="flex-1">
                <label className="text-xs text-gray-400 mb-1 block">Last Name</label>
                <input 
                  type="text" 
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Doe"
                  className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-white/30 transition-colors backdrop-blur-md"
                />
              </div>
            </div>
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Phone or Email</label>
              <input 
                type="text" 
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="+91 00000 00000"
                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-white/30 transition-colors backdrop-blur-md"
              />
            </div>
            
            <div className="flex items-center gap-2 mt-1">
              <input 
                type="checkbox" 
                id="remember_signup" 
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-gray-500 text-white bg-black/20 focus:ring-0 focus:ring-offset-0"
              />
              <label htmlFor="remember_signup" className="text-xs text-gray-400 cursor-pointer hover:text-white transition-colors">
                Stay signed in
              </label>
            </div>

            <button 
              onClick={() => setStep("otp")}
              className="w-full mt-2 flex items-center justify-center gap-2 bg-white text-black font-medium py-3 rounded-xl hover:bg-gray-200 transition-colors"
            >
              Continue <ArrowRight size={16} />
            </button>
          </motion.div>
        ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-4">
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Set Password / Enter OTP</label>
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="• • • • • •"
                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-center text-xl tracking-[0.5em] text-white placeholder-gray-600 focus:outline-none focus:border-white/30 transition-colors backdrop-blur-md"
              />
            </div>
            <button 
              onClick={handleCredentialsSignup}
              className="w-full mt-4 flex items-center justify-center gap-2 bg-white text-black font-medium py-3 rounded-xl hover:bg-gray-200 transition-colors"
            >
              Create Account <UserPlus size={16} />
            </button>
            <button 
              onClick={() => setStep("phone")}
              className="mt-2 text-xs text-gray-400 hover:text-white transition-colors text-center"
            >
              Go Back
            </button>
          </motion.div>
        )}

        <div className="mt-8 text-center text-sm text-gray-400">
          Already have an account? <Link href="/login" className="text-white hover:underline">Sign in</Link>
        </div>
      </motion.div>
    </main>
  );
}
