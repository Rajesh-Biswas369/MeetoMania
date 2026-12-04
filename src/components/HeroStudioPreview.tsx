"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { AnimatedBackground } from "@/components/ui/animated-background";
import { CircularTimerRing } from "@/components/ui/circular-timer-ring";

interface HeroStudioPreviewProps {
  isAuthenticated: boolean;
}

const AI_PRESETS = [
  {
    id: "nyquist",
    label: "Control Theory",
    formula: "1 + G(jω)H(jω) = 0",
    explanation: "Loop transfer function poles cross the imaginary axis at marginal stability.",
  },
  {
    id: "bayes",
    label: "Probability",
    formula: "P(A|B) = P(B|A)P(A) / P(B)",
    explanation: "Posterior belief updates proportionally to likelihood over marginal evidence.",
  },
  {
    id: "euler",
    label: "Complex Analysis",
    formula: "e^(iθ) = cos(θ) + i·sin(θ)",
    explanation: "Unit circle rotation linking exponential growth to harmonic oscillation.",
  },
];

export function HeroStudioPreview({ isAuthenticated }: HeroStudioPreviewProps) {
  const prefersReduced = useReducedMotion();
  const [secondsLeft, setSecondsLeft] = useState(24 * 60 + 59);
  const [presetId, setPresetId] = useState("nyquist");

  useEffect(() => {
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 25 * 60 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const activePreset = AI_PRESETS.find((p) => p.id === presetId) ?? AI_PRESETS[0];

  const fadeUp = (delay = 0) => ({
    initial: prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 },
    animate: prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 },
    transition: {
      duration: prefersReduced ? 0.15 : 0.48,
      delay: prefersReduced ? 0 : delay,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  });

  return (
    <section className="hero-atmosphere border-b border-white/[0.06]">
      <div className="max-w-6xl mx-auto px-6 pt-10 pb-20">
        <div className="max-w-3xl">
          <motion.p
            {...fadeUp(0)}
            className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#9E9EA9]"
          >
            REAL-TIME STUDY ROOMS · GEMINI 4 HYDROGEN
          </motion.p>

          <motion.h1
            {...fadeUp(0.06)}
            className="mt-5 text-5xl sm:text-7xl font-bold tracking-[-0.04em] leading-[1.02] text-[#F5F5F7]"
          >
            Free AI Study Rooms.{" "}
            <span className="bg-gradient-to-br from-[#FF4518] via-[#EF233C] to-[#881337] bg-clip-text text-transparent">
              Stay Synced.
            </span>
          </motion.h1>

          <motion.p
            {...fadeUp(0.12)}
            className="mt-6 text-base sm:text-lg text-[#9E9EA9] max-w-[520px] leading-relaxed"
          >
            Zero-clutter WebRTC study studios with stage-casted Pomodoro clocks, live vector
            whiteboards, and multimodal AI tutoring.
          </motion.p>

          <motion.div
            {...fadeUp(0.18)}
            className="mt-9 flex flex-wrap items-center gap-3.5"
          >
            <Link
              href={isAuthenticated ? "/dashboard" : "/login"}
              className="px-6 py-3.5 rounded-xl bg-fiery text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF233C]"
            >
              Continue with Meet-O-Mania
            </Link>
            <Link
              href={isAuthenticated ? "/dashboard#join" : "/login"}
              className="px-5 py-3.5 rounded-xl bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.08] hover:border-white/[0.16] text-sm font-medium text-[#F5F5F7] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF233C]"
            >
              Join via Code
            </Link>
          </motion.div>
        </div>

        {/* 21st.dev-inspired Interactive Live Studio Frame */}
        <motion.div
          {...fadeUp(0.24)}
          id="workspace"
          className="mt-16 rounded-2xl bg-[#111114] border border-white/[0.08] shadow-2xl overflow-hidden"
        >
          {/* Window Chrome */}
          <div className="px-4 py-3 border-b border-white/[0.06] bg-[#0B0B0E] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-white/[0.12]" />
              <span className="w-2.5 h-2.5 rounded-full bg-white/[0.12]" />
              <span className="w-2.5 h-2.5 rounded-full bg-white/[0.12]" />
              <span className="ml-3 font-mono text-[11px] text-[#5E5E69]">
                meetomania.studio/room/mm-7k9p-2x4
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono text-[11px]">
              <span className="px-2.5 py-0.5 rounded bg-[#141418] border border-[#FACC15]/25 text-[#9E9EA9]">
                MM ID: <strong className="text-[#FACC15]">7K9P2X</strong>
              </span>
              <span className="text-[#EF233C] hidden sm:inline">● FOCUS LIVE</span>
            </div>
          </div>

          <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-4 bg-[#070709]">
            {/* Left Flanking Participants */}
            <div className="lg:col-span-3 space-y-3">
              <div className="rounded-xl bg-[#121216] border border-[#EF233C]/60 shadow-ember-rim p-4 h-36 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#EF233C]">
                    Active Speaker
                  </span>
                  <span className="font-mono text-[10px] text-[#5E5E69]">K7M9P2</span>
                </div>
                <div className="w-10 h-10 rounded-full bg-[#1B1B21] border border-white/[0.1] flex items-center justify-center font-mono text-sm font-semibold text-[#F5F5F7] self-center">
                  AK
                </div>
                <div className="text-xs font-medium text-[#F5F5F7]">Aarav K.</div>
              </div>

              <div className="rounded-xl bg-[#121216] border border-white/[0.08] p-4 h-36 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#5E5E69]">
                    Peer
                  </span>
                  <span className="font-mono text-[10px] text-[#5E5E69]">4N8Q2X</span>
                </div>
                <div className="w-10 h-10 rounded-full bg-[#1B1B21] border border-white/[0.08] flex items-center justify-center font-mono text-sm font-semibold text-[#9E9EA9] self-center">
                  SR
                </div>
                <div className="text-xs font-medium text-[#9E9EA9]">Sana R.</div>
              </div>
            </div>

            {/* Central Casted Pomodoro with Circular Ring + SlidingNumber */}
            <div className="lg:col-span-5 rounded-xl bg-[#0E0E11] border border-white/[0.08] p-6 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#EF233C] mb-3">
                SYNCED POMODORO · CYCLE 02
              </span>
              <CircularTimerRing
                progress={((25 * 60 - secondsLeft) / (25 * 60)) * 100}
                size={168}
                strokeWidth={5}
                variant="focus"
              >
                <div className="font-mono tabular-nums leading-none tracking-tight text-4xl font-bold text-[#F5F5F7] flex items-center justify-center select-none">
                  <span>{String(mins).padStart(2, "0")}</span>
                  <span className="mx-1 text-[#5E5E69]">:</span>
                  <span>{String(secs).padStart(2, "0")}</span>
                </div>
              </CircularTimerRing>
              <div className="mt-5 w-full max-w-xs text-left space-y-1.5 border-t border-white/[0.06] pt-4">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#5E5E69]">
                  Room Study Goals
                </div>
                <div className="text-xs text-[#F5F5F7] flex items-center justify-between">
                  <span>Derive Nyquist Stability Criterion</span>
                  <span className="font-mono text-[10px] text-[#EF233C]">ACTIVE</span>
                </div>
                <div className="text-xs text-[#5E5E69] line-through">
                  Solve Bode Plot Gain Margin Set #4
                </div>
              </div>
            </div>

            {/* Interactive Meet Master AI Preview */}
            <div className="lg:col-span-4 rounded-xl bg-[#121216] border border-white/[0.08] p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#9E9EA9]">
                    Meet Master AI
                  </span>
                  <span className="font-mono text-[10px] text-[#FACC15]">xhigh</span>
                </div>

                <div className="mt-3 inline-flex w-full rounded-lg bg-[#0E0E11] border border-white/[0.08] p-1">
                  <AnimatedBackground
                    defaultValue={presetId}
                    onValueChange={(val) => {
                      if (val) setPresetId(val);
                    }}
                    className="bg-[#1B1B21] border border-white/[0.08]"
                  >
                    {AI_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        data-id={p.id}
                        className="flex-1 py-1 px-1.5 text-[10px] font-medium text-[#9E9EA9] data-[checked=true]:text-[#F5F5F7]"
                      >
                        {p.label}
                      </button>
                    ))}
                  </AnimatedBackground>
                </div>

                <p className="mt-3 text-xs text-[#9E9EA9] leading-relaxed">
                  {activePreset.explanation}
                </p>
                <div className="mt-2.5 p-2.5 rounded-lg bg-[#09090B] border border-white/[0.06] font-mono text-xs text-[#F5F5F7]">
                  {activePreset.formula}
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex items-center justify-between font-mono text-[10px] text-[#5E5E69]">
                <span>gemini-2.5-flash</span>
                <span className="text-[#9E9EA9]">KaTeX Ready</span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
