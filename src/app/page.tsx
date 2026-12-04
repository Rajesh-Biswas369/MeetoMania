import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { BrandWordmark } from "@/components/BrandWordmark";
import { HeroStudioPreview } from "@/components/HeroStudioPreview";
import { CircularTimerRing } from "@/components/ui/circular-timer-ring";

export default async function HomePage() {
  const session = await getServerSession(authOptions);

  return (
    <div className="min-h-screen bg-[#070709] text-[#F5F5F7] flex flex-col relative overflow-x-hidden">
      {/* Minimal Fixed Top Navigation */}
      <header className="fixed top-0 inset-x-0 z-40 backdrop-blur-md bg-[#070709]/80 border-b border-white/[0.06]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <BrandWordmark size="md" />

          <nav className="hidden md:flex items-center gap-8 text-xs font-medium text-[#9E9EA9]">
            <a href="#workspace" className="hover:text-[#F5F5F7] transition-colors">
              Workspace
            </a>
            <a href="#engine" className="hover:text-[#F5F5F7] transition-colors">
              Study Engine
            </a>
            <a href="#meet-master" className="hover:text-[#F5F5F7] transition-colors">
              Meet Master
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

      <main className="flex-1 pt-16 pb-24">
        <HeroStudioPreview isAuthenticated={Boolean(session)} />

        {/* Asymmetric 12-Column Editorial Bento Grid (7+5, 4+4+4, 12 or 5+7) */}
        <section id="engine" className="max-w-6xl mx-auto px-6 pt-20">
          <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#5E5E69]">
                ARCHITECTURE
              </p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#F5F5F7]">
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
      </main>

      <footer className="border-t border-white/[0.06] bg-[#070709]">
        <div className="max-w-6xl mx-auto px-6 py-7 flex flex-col sm:flex-row items-center justify-between gap-4">
          <BrandWordmark size="sm" />
          <div className="flex items-center gap-6 text-xs text-[#5E5E69]">
            <Link href="/login" className="hover:text-[#F5F5F7] transition-colors">
              Sign In
            </Link>
            <Link href="/dashboard" className="hover:text-[#F5F5F7] transition-colors">
              Dashboard
            </Link>
            <span className="font-mono">Meet-O-Mania Studio</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
