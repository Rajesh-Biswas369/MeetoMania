import type { Metadata } from "next";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { BrandWordmark } from "@/components/BrandWordmark";
import { HeroStudioPreview } from "@/components/HeroStudioPreview";
import { CircularTimerRing } from "@/components/ui/circular-timer-ring";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  HOMEPAGE_FAQS,
  SITE_DESCRIPTION,
  SITE_TITLE_DEFAULT,
} from "@/lib/seo";

export const metadata: Metadata = {
  title: {
    absolute: SITE_TITLE_DEFAULT,
  },
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
};

export default async function HomePage() {
  const session = await getServerSession(authOptions);

  return (
    <div className="min-h-screen bg-[#070709] text-[#F5F5F7] flex flex-col relative overflow-x-hidden">
      <JsonLd />

      {/* Minimal Fixed Top Navigation */}
      <header className="fixed top-0 inset-x-0 z-40 backdrop-blur-md bg-[#070709]/80 border-b border-white/[0.06]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" aria-label="Meet-O-Mania Home">
            <BrandWordmark size="md" />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-xs font-medium text-[#9E9EA9]"
          >
            <a href="#workspace" className="hover:text-[#F5F5F7] transition-colors">
              Workspace
            </a>
            <a href="#engine" className="hover:text-[#F5F5F7] transition-colors">
              Study Engine
            </a>
            <a href="#how-it-works" className="hover:text-[#F5F5F7] transition-colors">
              How It Works
            </a>
            <a href="#faq" className="hover:text-[#F5F5F7] transition-colors">
              FAQ
            </a>
            <a href="#privacy" className="hover:text-[#F5F5F7] transition-colors">
              Privacy
            </a>
          </nav>

          <Link
            href={session ? "/dashboard" : "/login"}
            className="px-4 py-2 rounded-lg bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.1] hover:border-white/[0.2] text-xs font-semibold text-[#F5F5F7] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF233C]"
          >
            {session ? "Open Studio" : "Sign In"}
          </Link>
        </div>
      </header>

      <main className="flex-1 pt-16 pb-20">
        <HeroStudioPreview isAuthenticated={Boolean(session)} />

        {/* Asymmetric 12-Column Editorial Bento Grid */}
        <section id="engine" aria-labelledby="engine-heading" className="max-w-6xl mx-auto px-6 pt-20">
          <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#5E5E69]">
                ARCHITECTURE
              </p>
              <h2
                id="engine-heading"
                className="mt-2 text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#F5F5F7]"
              >
                Engineered for Deep Work
              </h2>
            </div>
            <p className="text-sm text-[#9E9EA9] max-w-sm">
              Six synchronized modules running inside a unified Node.js and P2P WebRTC studio.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* 01 - WebRTC Mesh (col-span-7) */}
            <div className="lg:col-span-7 studio-surface rounded-2xl p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#EF233C]">01</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#5E5E69]">
                    ADAPTIVE P2P MESH
                  </span>
                </div>
                <h3 className="mt-4 text-xl font-semibold tracking-tight text-[#F5F5F7]">
                  Broadcast-Grade WebRTC Rooms
                </h3>
                <p className="mt-2 text-sm text-[#9E9EA9] max-w-lg leading-relaxed">
                  Sub-second audio/video signaling, active-speaker detection, and automatic 360p
                  eco throttling for 5+ participant rooms on zero-cost infrastructure.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-white/[0.06] flex flex-wrap gap-2 font-mono text-[11px] text-[#9E9EA9]">
                <span className="px-2.5 py-1 rounded bg-[#0E0E11] border border-white/[0.06]">
                  M · Mute
                </span>
                <span className="px-2.5 py-1 rounded bg-[#0E0E11] border border-white/[0.06]">
                  V · Camera
                </span>
                <span className="px-2.5 py-1 rounded bg-[#0E0E11] border border-white/[0.06]">
                  S · Screen Stage
                </span>
              </div>
            </div>

            {/* 02 - 6-Char MM ID (col-span-5) */}
            <div className="lg:col-span-5 studio-surface rounded-2xl p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#EF233C]">02</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#5E5E69]">
                    IDENTITY ROUTING
                  </span>
                </div>
                <h3 className="mt-4 text-xl font-semibold tracking-tight text-[#F5F5F7]">
                  Permanent 6-Char MM ID
                </h3>
                <p className="mt-2 text-sm text-[#9E9EA9] leading-relaxed">
                  Collision-safe identity omitting ambiguous glyphs (0, O, 1, I, L). Ring friends
                  live or queue 24-hour invites.
                </p>
              </div>
              <div className="mt-6 p-3.5 rounded-xl bg-[#0E0E11] border border-white/[0.06] flex items-center justify-between">
                <span className="font-mono text-lg font-bold tracking-[0.28em] text-[#FACC15]">
                  7K9P2X
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#EF233C]">
                  MM ID · ONLINE
                </span>
              </div>
            </div>

            {/* 03 - Central Stage Timers (col-span-4) */}
            <div className="lg:col-span-4 studio-surface rounded-2xl p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#EF233C]">03</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#5E5E69]">
                    STAGE CLOCK
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-semibold tracking-tight text-[#F5F5F7]">
                  Casted Pomodoro & Drills
                </h3>
                <p className="mt-2 text-sm text-[#9E9EA9] leading-relaxed">
                  Setting any timer casts it to the central stage with peers flanking left and
                  right.
                </p>
              </div>
              <div className="mt-6 flex items-center justify-between gap-4 pt-4 border-t border-white/[0.06]">
                <div>
                  <div className="font-mono tabular-nums text-lg font-bold text-[#F5F5F7]">
                    25:00
                  </div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#9E9EA9]">
                    FOCUS RING
                  </div>
                </div>
                <CircularTimerRing progress={68} size={44} strokeWidth={4} variant="focus" />
              </div>
            </div>

            {/* 04 - Collaborative Whiteboard (col-span-4) */}
            <div className="lg:col-span-4 studio-surface rounded-2xl p-7 flex flex-col justify-between relative overflow-hidden">
              <div
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
                  backgroundSize: "24px 24px",
                }}
              />
              <div className="relative z-10">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#EF233C]">04</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#5E5E69]">
                    VECTOR BOARD
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-semibold tracking-tight text-[#F5F5F7]">
                  Math & Diagram Canvas
                </h3>
                <p className="mt-2 text-sm text-[#9E9EA9] leading-relaxed">
                  Matte chalkboard and math grids synced over Socket.IO with PNG export and AI
                  analysis.
                </p>
              </div>
              <div className="relative z-10 mt-6 pt-4 border-t border-white/[0.06] font-mono text-[11px] text-[#9E9EA9]">
                1280 × 720 LOGICAL
              </div>
            </div>

            {/* 05 - Inline Text & PDF Export (col-span-4) */}
            <div className="lg:col-span-4 studio-surface rounded-2xl p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#EF233C]">05</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#5E5E69]">
                    BLUETOOTH AUDIO
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-semibold tracking-tight text-[#F5F5F7]">
                  Live Audio &amp; Speaker Routing
                </h3>
                <p className="mt-2 text-sm text-[#9E9EA9] leading-relaxed">
                  Hot-plug Bluetooth mic &amp; headset switching, live input meters, and instant
                  speaker output testing.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-white/[0.06] flex items-center justify-between font-mono text-[11px]">
                <span className="text-[#9E9EA9]">HOT-PLUG DEVICE SYNC</span>
                <span className="text-[#FACC15]">AUDIO</span>
              </div>
            </div>

            {/* 06 - Meet Master AI (col-span-12) */}
            <div
              id="meet-master"
              className="lg:col-span-12 studio-surface rounded-2xl p-7 flex flex-col md:flex-row md:items-center justify-between gap-6"
            >
              <div className="max-w-xl">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-[#EF233C]">06</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#FACC15]">
                    GEMINI 4 HYDROGEN · MULTIMODAL
                  </span>
                </div>
                <h3 className="mt-3 text-xl font-semibold tracking-tight text-[#F5F5F7]">
                  Meet Master AI — Study Tutor & Meeting Assistant
                </h3>
                <p className="mt-2 text-sm text-[#9E9EA9] leading-relaxed">
                  Stream step-by-step KaTeX derivations from homework photos, PDFs, or your live
                  Whiteboard snapshot, with selectable Medium, High, and Deep thinking depth.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#09090B] border border-white/[0.06] font-mono text-xs text-[#F5F5F7] shrink-0">
                <div className="text-[#5E5E69] text-[10px] uppercase mb-1">
                  KaTeX Output Stream
                </div>
                <span className="text-[#EF233C]">∫</span> e^(-x²) dx = √π
              </div>
            </div>
          </div>
        </section>

        {/* How It Works (3-Step Synchronized Workflow) */}
        <section
          id="how-it-works"
          aria-labelledby="how-it-works-heading"
          className="max-w-6xl mx-auto px-6 pt-20"
        >
          <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#5E5E69]">
                WORKFLOW
              </p>
              <h2
                id="how-it-works-heading"
                className="mt-2 text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#F5F5F7]"
              >
                Start a Study Room in 3 Steps
              </h2>
            </div>
            <p className="text-sm text-[#9E9EA9] max-w-sm">
              Zero installs or paid accounts. Go from sign-in to a synced group study call in
              seconds.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <article className="studio-surface rounded-2xl p-7 flex flex-col justify-between">
              <div>
                <span className="font-mono text-xs text-[#EF233C]">STEP 01</span>
                <h3 className="mt-3 text-lg font-semibold tracking-tight text-[#F5F5F7]">
                  Claim Your 6-Char MM ID
                </h3>
                <p className="mt-2 text-sm text-[#9E9EA9] leading-relaxed">
                  Sign in with Google to receive your permanent 6-character Meet-O-Mania ID for
                  one-click friend calls and 24-hour study invitations.
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-white/[0.06] font-mono text-[11px] text-[#FACC15]">
                INSTANT BROWSER IDENTITY
              </div>
            </article>

            <article className="studio-surface rounded-2xl p-7 flex flex-col justify-between">
              <div>
                <span className="font-mono text-xs text-[#EF233C]">STEP 02</span>
                <h3 className="mt-3 text-lg font-semibold tracking-tight text-[#F5F5F7]">
                  Launch Room &amp; Share Link
                </h3>
                <p className="mt-2 text-sm text-[#9E9EA9] leading-relaxed">
                  Open an instant study room, configure mic/camera or join muted without permissions,
                  and share your unique room link or ring partners live.
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-white/[0.06] font-mono text-[11px] text-[#FACC15]">
                P2P WEBRTC VIDEO &amp; AUDIO
              </div>
            </article>

            <article className="studio-surface rounded-2xl p-7 flex flex-col justify-between">
              <div>
                <span className="font-mono text-xs text-[#EF233C]">STEP 03</span>
                <h3 className="mt-3 text-lg font-semibold tracking-tight text-[#F5F5F7]">
                  Sync Timers, Board &amp; AI
                </h3>
                <p className="mt-2 text-sm text-[#9E9EA9] leading-relaxed">
                  Cast Pomodoro cycles with individual shared goal checklists, annotate the multi-page
                  whiteboard with PDF export, and ask Meet Master AI with KaTeX output.
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-white/[0.06] font-mono text-[11px] text-[#FACC15]">
                EXPORTABLE STUDY ARTIFACTS
              </div>
            </article>
          </div>
        </section>

        {/* Visible FAQ Accordion (Matches JSON-LD FAQPage schema word-for-word) */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="max-w-6xl mx-auto px-6 pt-20"
        >
          <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#5E5E69]">
                QUESTIONS &amp; ANSWERS
              </p>
              <h2
                id="faq-heading"
                className="mt-2 text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#F5F5F7]"
              >
                Frequently Asked Questions
              </h2>
            </div>
            <Link
              href={session ? "/dashboard" : "/login"}
              className="text-xs font-semibold text-[#FACC15] hover:underline"
            >
              {session ? "Launch a study room now" : "Sign in to start studying free"}
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {HOMEPAGE_FAQS.map((faq, idx) => (
              <details
                key={faq.question}
                open={idx < 2}
                className="group studio-surface rounded-2xl p-6 transition-colors open:border-[#EF233C]/35"
              >
                <summary className="cursor-pointer list-none flex items-start justify-between gap-4">
                  <h3 className="text-base font-semibold tracking-tight text-[#F5F5F7] leading-snug">
                    {faq.question}
                  </h3>
                  <span
                    aria-hidden="true"
                    className="font-mono text-sm text-[#EF233C] shrink-0 transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm text-[#9E9EA9] leading-relaxed">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer
        id="privacy"
        aria-labelledby="privacy-heading"
        className="border-t border-white/[0.06] bg-[#070709]"
      >
        <div className="max-w-6xl mx-auto px-6 py-10 space-y-8">
          <div className="rounded-2xl bg-[#0E0E11] border border-white/[0.06] p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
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
              <p className="mt-2 text-xs text-[#9E9EA9] leading-relaxed">
                When you continue with Google on Meet-O-Mania, we access only your basic Google
                profile (name, email address, and profile photo) to authenticate your session,
                generate your permanent 6-character MM ID, and save room history and study goal
                checklists. Meet-O-Mania never sells personal data, never displays third-party ads,
                and transmits live video and audio directly over peer-to-peer WebRTC connections.
              </p>
            </div>
            <div className="shrink-0 flex flex-wrap gap-3">
              <Link
                href={session ? "/dashboard" : "/login"}
                className="px-4 py-2.5 rounded-xl bg-fiery text-xs font-semibold text-white"
              >
                {session ? "Go to Study Dashboard" : "Sign In with Google"}
              </Link>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-white/[0.06]">
            <Link href="/" aria-label="Return to Meet-O-Mania homepage">
              <BrandWordmark size="sm" />
            </Link>
            <div className="flex flex-wrap items-center gap-6 text-xs text-[#9E9EA9]">
              <a href="#engine" className="hover:text-[#F5F5F7] transition-colors">
                Study Room Features
              </a>
              <a href="#how-it-works" className="hover:text-[#F5F5F7] transition-colors">
                How Meet-O-Mania Works
              </a>
              <a href="#faq" className="hover:text-[#F5F5F7] transition-colors">
                Study Room FAQ
              </a>
              <Link href="/login" className="hover:text-[#F5F5F7] transition-colors">
                Google Sign-In
              </Link>
              <Link href="/dashboard" className="hover:text-[#F5F5F7] transition-colors">
                Studio Dashboard
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
