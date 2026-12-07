import React from "react";
import Link from "next/link";
import { Mail, MessageCircle } from "lucide-react";

interface StudioFooterProps {
  variant: "landing" | "studio";
  isAuthenticated?: boolean;
}

function GitHubGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

function LinkedInGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
    </svg>
  );
}

export function StudioFooter({
  variant,
  isAuthenticated = false,
}: StudioFooterProps) {
  return (
    <footer
      id={variant === "landing" ? "privacy" : "studio-footer"}
      aria-labelledby={variant === "landing" ? "privacy-heading" : undefined}
      className="relative border-t border-white/[0.08] bg-[#040406] text-[#F5F5F7] overflow-hidden"
    >
      {/* Subtle Dual-Ember Ambient Edge Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#EF233C]/[0.06] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 w-72 h-72 rounded-full bg-[#FACC15]/[0.05] blur-3xl"
      />

      <div className="relative max-w-6xl mx-auto px-6 pt-12 pb-8 space-y-10">
        {variant === "landing" && (
          <div className="rounded-2xl bg-[#0B0B0E] border border-white/[0.06] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="max-w-2xl">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#FACC15]">
                GOOGLE OAUTH PRIVACY SUMMARY
              </p>
              <h2
                id="privacy-heading"
                className="mt-1.5 text-base font-semibold tracking-tight text-[#F5F5F7]"
              >
                Privacy &amp; Google Sign-In Data Usage
              </h2>
              <p className="mt-1.5 text-xs text-[#9E9EA9] leading-relaxed">
                When you continue with Google on Meet-O-Mania, we access only your basic Google
                profile (name, email address, and profile photo) to authenticate your session,
                generate your permanent 6-character MM ID, and save room history and study goal
                checklists. Meet-O-Mania never sells personal data, never displays third-party ads,
                and transmits live video and audio directly over peer-to-peer WebRTC connections.
              </p>
            </div>
            <div className="shrink-0">
              <Link
                href={isAuthenticated ? "/dashboard" : "/login"}
                className="inline-block px-4 py-2.5 rounded-xl bg-fiery text-xs font-semibold text-white"
              >
                {isAuthenticated ? "Go to Study Dashboard" : "Sign In with Google"}
              </Link>
            </div>
          </div>
        )}

        {/* 5-Column Studio Showcase Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-6">
          {/* Col 1: Brand Showcase */}
          <div className="lg:col-span-3 space-y-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#9E9EA9]">
              BUILT FOR DEEP FOCUS
            </p>
            <div className="text-2xl sm:text-[26px] font-extrabold tracking-[0.06em] leading-[1.1] uppercase">
              <span className="block bg-gradient-to-r from-[#FF6B35] via-[#EF233C] to-[#FACC15] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(239,35,60,0.35)]">
                MEET-O
              </span>
              <span className="block bg-gradient-to-r from-[#FDE047] via-[#FACC15] to-[#FF6B35] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(250,204,21,0.28)]">
                MANIA
              </span>
            </div>
            <p className="text-xs text-[#9E9EA9] leading-relaxed max-w-xs">
              Collaborative WebRTC study rooms with synced Pomodoro timers, multi-page vector
              whiteboards, and Meet Master AI.
            </p>
          </div>

          {/* Col 2: Explore */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#F5F5F7]">
              EXPLORE
            </h3>
            <ul className="space-y-2 text-xs text-[#9E9EA9]">
              {variant === "landing" ? (
                <>
                  <li>
                    <a href="#workspace" className="hover:text-[#F5F5F7] transition-colors">
                      Workspace
                    </a>
                  </li>
                  <li>
                    <a href="#engine" className="hover:text-[#F5F5F7] transition-colors">
                      Study Engine
                    </a>
                  </li>
                  <li>
                    <a href="#how-it-works" className="hover:text-[#F5F5F7] transition-colors">
                      How It Works
                    </a>
                  </li>
                  <li>
                    <Link href="/dashboard" className="hover:text-[#F5F5F7] transition-colors">
                      Studio Dashboard
                    </Link>
                  </li>
                  <li>
                    <Link href="/login" className="hover:text-[#F5F5F7] transition-colors">
                      Sign In
                    </Link>
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <Link href="/" className="hover:text-[#F5F5F7] transition-colors">
                      Home
                    </Link>
                  </li>
                  <li>
                    <a href="#join" className="hover:text-[#F5F5F7] transition-colors">
                      Start Study Room
                    </a>
                  </li>
                  <li>
                    <a href="#recent-rooms" className="hover:text-[#F5F5F7] transition-colors">
                      Recent Rooms
                    </a>
                  </li>
                  <li>
                    <Link href="/#faq" className="hover:text-[#F5F5F7] transition-colors">
                      FAQ
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </div>

          {/* Col 3: Located At */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#F5F5F7]">
              LOCATED AT
            </h3>
            <p className="text-xs text-[#9E9EA9] leading-relaxed">
              Department Of Electrical Engineering,
              <br />
              Jadavpur University, Kolkata - 700032,
              <br />
              West Bengal, India
            </p>
          </div>

          {/* Col 4: Follow Us + Legal */}
          <div className="lg:col-span-2 space-y-5">
            <div className="space-y-3">
              <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#F5F5F7]">
                FOLLOW US
              </h3>
              <div className="flex items-center gap-2.5">
                <a
                  href="https://github.com/Rajesh-Biswas369"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="GitHub profile of Rajesh Biswas"
                  title="GitHub · Rajesh-Biswas369"
                  className="w-9 h-9 rounded-full bg-[#111116] border border-white/[0.12] hover:border-[#FACC15]/60 flex items-center justify-center text-[#9E9EA9] hover:text-[#F5F5F7] transition-colors"
                >
                  <GitHubGlyph className="w-4 h-4" />
                </a>
                <a
                  href="https://www.linkedin.com/in/rajesh-biswas-1025a7418"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LinkedIn profile of Rajesh Biswas"
                  title="LinkedIn · Rajesh Biswas"
                  className="w-9 h-9 rounded-full bg-[#111116] border border-white/[0.12] hover:border-[#EF233C]/60 flex items-center justify-center text-[#9E9EA9] hover:text-[#F5F5F7] transition-colors"
                >
                  <LinkedInGlyph className="w-4 h-4" />
                </a>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#F5F5F7]">
                LEGAL
              </h3>
              <ul className="space-y-1.5 text-xs text-[#9E9EA9]">
                <li>
                  <Link href="/#privacy" className="hover:text-[#F5F5F7] transition-colors">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link href="/#faq" className="hover:text-[#F5F5F7] transition-colors">
                    Terms &amp; FAQ
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* Col 5: Creator */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#F5F5F7]">
              CREATOR
            </h3>
            <div className="text-lg font-extrabold tracking-[0.06em] leading-[1.15] uppercase">
              <span className="block bg-gradient-to-r from-[#FF8C42] via-[#FACC15] to-[#EF233C] bg-clip-text text-transparent drop-shadow-[0_0_16px_rgba(255,140,66,0.32)]">
                RAJESH
              </span>
              <span className="block bg-gradient-to-r from-[#FF8C42] via-[#EF233C] to-[#FACC15] bg-clip-text text-transparent drop-shadow-[0_0_16px_rgba(239,35,60,0.28)]">
                BISWAS
              </span>
            </div>
            <p className="font-mono text-[11px] text-[#FACC15]">
              creator : @rajeshbiswas0510
            </p>

            <ul className="space-y-2 text-xs text-[#9E9EA9] pt-1">
              <li>
                <a
                  href="https://wa.me/919874952304"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 hover:text-[#F5F5F7] transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#9E9EA9]" />
                  <span>WhatsApp</span>
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/Rajesh-Biswas369"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 hover:text-[#F5F5F7] transition-colors"
                >
                  <GitHubGlyph className="w-3.5 h-3.5 text-[#9E9EA9]" />
                  <span>GitHub</span>
                </a>
              </li>
              <li>
                <a
                  href="https://www.linkedin.com/in/rajesh-biswas-1025a7418"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 hover:text-[#F5F5F7] transition-colors"
                >
                  <LinkedInGlyph className="w-3.5 h-3.5 text-[#9E9EA9]" />
                  <span>LinkedIn</span>
                </a>
              </li>
              <li>
                <a
                  href="mailto:rajeshbiswas0510@gmail.com"
                  className="inline-flex items-center gap-2 hover:text-[#F5F5F7] transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-[#9E9EA9]" />
                  <span>Gmail</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright Divider Row */}
        <div className="pt-6 border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-[#5E5E69]">
          <span>&copy; 2026 Meet-O-Mania. All rights reserved.</span>
          <span className="font-mono">
            Engineered by Rajesh Biswas · J.U. Electrical Engineering
          </span>
        </div>
      </div>
    </footer>
  );
}
