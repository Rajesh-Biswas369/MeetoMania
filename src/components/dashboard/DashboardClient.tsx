"use client";

import React, { useCallback, useEffect, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { BrandWordmark } from "@/components/BrandWordmark";
import { StudioFooter } from "@/components/StudioFooter";
import { useToast } from "@/components/ToastContext";
import { extractRoomCode } from "@/lib/mateId";
import { SlidingNumber } from "@/components/ui/sliding-number";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Check, Copy, LogOut, X } from "lucide-react";

interface StudyStats {
  totalFocusMinutes: number;
  completedPomodoros: number;
  sessionsJoined: number;
}

interface MeetingSummary {
  _id: string;
  roomCode: string;
  title: string;
  subject?: string;
  hostMateId: string;
  isActive: boolean;
  participants: { mateId: string; name: string }[];
  updatedAt: string;
}

interface PendingInvite {
  _id: string;
  roomCode: string;
  meetingTitle: string;
  fromName: string;
  fromMateId: string;
  status: string;
  createdAt: string;
}

export function DashboardClient() {
  const { data: session } = useSession();
  const router = useRouter();
  const { addToast } = useToast();

  const [copiedId, setCopiedId] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [creating, setCreating] = useState(false);
  const [joinInput, setJoinInput] = useState("");

  const [stats, setStats] = useState<StudyStats>({
    totalFocusMinutes: 0,
    completedPomodoros: 0,
    sessionsJoined: 0,
  });
  const [meetings, setMeetings] = useState<MeetingSummary[]>([]);
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const loadDashboardData = useCallback(async () => {
    try {
      const [mRes, iRes] = await Promise.all([
        fetch("/api/meetings", { cache: "no-store" }),
        fetch("/api/invites", { cache: "no-store" }),
      ]);

      if (mRes.ok) {
        const mData = await mRes.json();
        setStats(mData.studyStats);
        setMeetings(mData.meetings ?? []);
      }
      if (iRes.ok) {
        const iData = await iRes.json();
        setInvites(iData.invites ?? []);
      }
    } catch {
      addToast({
        type: "error",
        title: "Could not refresh dashboard",
        description: "Check your connection.",
      });
    } finally {
      setLoadingData(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  useEffect(() => {
    const onNewInvite = () => loadDashboardData();
    window.addEventListener("meetmate:invite-updated", onNewInvite);
    return () => window.removeEventListener("meetmate:invite-updated", onNewInvite);
  }, [loadDashboardData]);

  // Cmd/Ctrl + K Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleCopyMateId = async () => {
    if (!session?.user?.mateId) return;
    await navigator.clipboard.writeText(session.user.mateId);
    setCopiedId(true);
    addToast({
      type: "success",
      title: `Copied MM ID: ${session.user.mateId}`,
      description: "Hosts can invite you directly using this 6-character code.",
    });
    setTimeout(() => setCopiedId(false), 2000);
  };

  const launchInstantSession = async (customTitle?: string, customSubject?: string) => {
    setCreating(true);
    try {
      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: (customTitle ?? title).trim() || "Study Session",
          subject: (customSubject ?? subject).trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create room");
      }
      router.push(`/room/${data.meeting.roomCode}`);
    } catch (err) {
      addToast({
        type: "error",
        title: "Failed to start session",
        description: err instanceof Error ? err.message : "Unknown error",
      });
      setCreating(false);
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    await launchInstantSession();
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const code = extractRoomCode(joinInput);
    if (!code || code.length < 4) {
      addToast({
        type: "error",
        title: "Invalid meeting link or code",
        description: "Paste a valid Meet-O-Mania URL or room code like mm-7k9p-2x4.",
      });
      return;
    }
    router.push(`/room/${code}`);
  };

  const handleRespondInvite = async (
    invite: PendingInvite,
    status: "accepted" | "declined"
  ) => {
    try {
      await fetch(`/api/invites/${invite._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      setInvites((prev) => prev.filter((i) => i._id !== invite._id));
      if (status === "accepted") {
        router.push(`/room/${invite.roomCode}`);
      } else {
        addToast({ type: "info", title: "Invitation declined" });
      }
    } catch {
      addToast({ type: "error", title: "Failed to update invite" });
    }
  };

  const mateId = session?.user?.mateId || "------";

  return (
    <div className="min-h-screen bg-[#070709] text-[#F5F5F7] flex flex-col">
      {/* Command-Style Top Identity Strip */}
      <header className="border-b border-white/[0.06] bg-[#070709]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <BrandWordmark size="md" />
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.08] text-xs text-[#9E9EA9] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF233C]"
            >
              <span>Quick Command</span>
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#0E0E11] border border-white/[0.08] text-[#5E5E69]">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {/* Tactile Brushed-Charcoal MM ID Badge */}
            <div className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-lg bg-[#141418] border border-[#FACC15]/25 shadow-surface-inset">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#9E9EA9]">
                MM ID
              </span>
              <span className="font-mono text-sm font-bold tracking-[0.2em] text-[#FACC15]">
                {mateId}
              </span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={handleCopyMateId}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] ${
                      copiedId
                        ? "bg-[#FACC15]/15 border-[#FACC15]/50 text-[#FACC15]"
                        : "bg-[#1B1B21] hover:bg-[#24242C] border-white/[0.08] text-[#9E9EA9] hover:text-[#F5F5F7]"
                    }`}
                    aria-label="Copy MM ID"
                  >
                    {copiedId ? (
                      <>
                        <Check className="w-3 h-3 text-[#FACC15]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span className="hidden sm:inline">Copy</span>
                      </>
                    )}
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  Hosts can invite you directly using {mateId}
                </TooltipContent>
              </Tooltip>
            </div>

            {/* User Profile & Sign Out */}
            <div className="flex items-center gap-2.5 pl-3 border-l border-white/[0.08]">
              {session?.user?.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={session.user.avatar}
                  alt={session.user.name}
                  className="w-8 h-8 rounded-full border border-white/[0.12] object-cover"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#141418] border border-white/[0.12] flex items-center justify-center font-mono text-xs font-semibold text-[#F5F5F7]">
                  {session?.user?.name?.charAt(0).toUpperCase() || "M"}
                </div>
              )}
              <span className="hidden sm:inline text-xs font-medium text-[#F5F5F7] max-w-[140px] truncate">
                {session?.user?.name}
              </span>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="p-2 rounded-lg text-[#9E9EA9] hover:text-[#EF233C] hover:bg-[#141418] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF233C]"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Keyboard Command Palette */}
      <CommandDialog open={cmdOpen} onOpenChange={setCmdOpen}>
        <CommandInput placeholder="Type a command or room action..." />
        <CommandList>
          <CommandEmpty>No matching commands.</CommandEmpty>
          <CommandGroup heading="Studio Actions">
            <CommandItem
              onSelect={() => {
                setCmdOpen(false);
                void launchInstantSession();
              }}
            >
              <span>Start Instant Study Session</span>
              <span className="font-mono text-[10px] text-[#EF233C]">LAUNCH</span>
            </CommandItem>
            <CommandItem
              onSelect={() => {
                setCmdOpen(false);
                void handleCopyMateId();
              }}
            >
              <span>Copy Permanent MM ID ({mateId})</span>
              <span className="font-mono text-[10px] text-[#FACC15]">COPY</span>
            </CommandItem>
            <CommandItem
              onSelect={() => {
                setCmdOpen(false);
                void signOut({ callbackUrl: "/login" });
              }}
            >
              <span>Sign Out</span>
              <span className="font-mono text-[10px] text-[#5E5E69]">AUTH</span>
            </CommandItem>
          </CommandGroup>
          {meetings.length > 0 && (
            <CommandGroup heading="Recent Rooms">
              {meetings.slice(0, 5).map((m) => (
                <CommandItem
                  key={m._id}
                  onSelect={() => {
                    setCmdOpen(false);
                    router.push(`/room/${m.roomCode}`);
                  }}
                >
                  <span>{m.title}</span>
                  <span className="font-mono text-[10px] text-[#9E9EA9]">
                    {m.roomCode}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-10 space-y-8">
        {/* Study Telemetry Row with SlidingNumber & Gold Highlights */}
        <section className="rounded-2xl bg-[#0E0E11] border border-white/[0.08] grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]">
          <div className="p-5 flex items-baseline justify-between sm:block">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#5E5E69]">
              Focus Minutes
            </span>
            <div className="sm:mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#FACC15]">
              <SlidingNumber value={stats.totalFocusMinutes} />
            </div>
          </div>
          <div className="p-5 flex items-baseline justify-between sm:block">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#5E5E69]">
              Completed Pomodoros
            </span>
            <div className="sm:mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#FACC15]">
              <SlidingNumber value={stats.completedPomodoros} />
            </div>
          </div>
          <div className="p-5 flex items-baseline justify-between sm:block">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#5E5E69]">
              Sessions Joined
            </span>
            <div className="sm:mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#F5F5F7]">
              <SlidingNumber value={stats.sessionsJoined} />
            </div>
          </div>
        </section>

        {/* Primary Action Deck */}
        <section id="join" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleCreateSession}
            className="lg:col-span-7 studio-surface rounded-2xl p-6 flex flex-col justify-between"
          >
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#EF233C]">
                01 · NEW STUDIO
              </span>
              <h1 className="mt-2 text-2xl font-bold tracking-[-0.03em] text-[#F5F5F7]">
                Start Instant Study Session
              </h1>
              <p className="text-sm text-[#9E9EA9] mt-1">
                WebRTC room with stage-casted Pomodoro, whiteboard, and Meet Master AI.
              </p>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5E5E69] mb-1.5">
                    Session Title
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Control Systems Midsem"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E0E11] border border-white/[0.08] text-sm text-[#F5F5F7] placeholder-[#5E5E69] focus:outline-none focus:border-[#EF233C]/50"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5E5E69] mb-1.5">
                    Subject (Optional)
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g., DSA / Linear Algebra"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E0E11] border border-white/[0.08] text-sm text-[#F5F5F7] placeholder-[#5E5E69] focus:outline-none focus:border-[#EF233C]/50"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end">
              <button
                type="submit"
                disabled={creating}
                className="px-5 py-2.5 rounded-xl bg-fiery text-sm font-semibold text-white transition-all disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF233C]"
              >
                {creating ? "Creating Studio..." : "Launch Study Room"}
              </button>
            </div>
          </form>

          <form
            onSubmit={handleJoinByCode}
            className="lg:col-span-5 studio-surface rounded-2xl p-6 flex flex-col justify-between"
          >
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9E9EA9]">
                02 · DIRECT ENTRY
              </span>
              <h2 className="mt-2 text-xl font-bold tracking-[-0.02em] text-[#F5F5F7]">
                Join via Link or Room Code
              </h2>
              <p className="text-sm text-[#9E9EA9] mt-1">
                Paste a room URL or slug such as{" "}
                <span className="font-mono text-[#F5F5F7]">mm-7k9p-2x4</span> and press Enter.
              </p>

              <div className="mt-5">
                <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5E5E69] mb-1.5">
                  Room Slug or URL
                </label>
                <input
                  type="text"
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value)}
                  placeholder="mm-xxxx-xxx"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E0E11] border border-white/[0.08] font-mono text-sm text-[#F5F5F7] placeholder-[#5E5E69] focus:outline-none focus:border-[#EF233C]/50"
                />
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#1B1B21] hover:bg-[#24242C] border border-white/[0.12] text-sm font-semibold text-[#F5F5F7] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF233C]"
              >
                Enter Lobby
              </button>
            </div>
          </form>
        </section>

        {/* Bottom Hairline Lists */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div id="recent-rooms" className="studio-surface rounded-2xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.06]">
              <h2 className="text-sm font-semibold tracking-tight text-[#F5F5F7]">
                Pending Invites
              </h2>
              <span className="font-mono text-[11px] text-[#9E9EA9]">
                {invites.length} PENDING
              </span>
            </div>

            {loadingData ? (
              <p className="text-xs font-mono text-[#5E5E69] py-8 text-center">
                Loading invites...
              </p>
            ) : invites.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm text-[#9E9EA9]">Inbox is clear.</p>
                <p className="text-xs text-[#5E5E69] mt-1">
                  Invitations sent to <span className="font-mono text-[#9E9EA9]">{mateId}</span>{" "}
                  appear here instantaneously.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {invites.map((invite) => (
                  <div
                    key={invite._id}
                    className="py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#F5F5F7] truncate">
                        {invite.meetingTitle}
                      </p>
                      <p className="text-xs text-[#9E9EA9] mt-0.5">
                        {invite.fromName}{" "}
                        <span className="font-mono text-[#5E5E69]">
                          ({invite.fromMateId})
                        </span>{" "}
                        ·{" "}
                        <span className="font-mono text-[11px] text-[#5E5E69]">
                          {new Date(invite.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRespondInvite(invite, "declined")}
                        className="p-2 rounded-lg bg-[#0E0E11] border border-white/[0.08] text-[#9E9EA9] hover:text-[#F5F5F7] hover:border-white/[0.16] transition-colors"
                        title="Decline"
                        aria-label="Decline invite"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespondInvite(invite, "accepted")}
                        className="px-3.5 py-1.5 rounded-lg bg-fiery text-xs font-semibold text-white transition-all"
                      >
                        Accept
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div id="recent-rooms" className="studio-surface rounded-2xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.06]">
              <h2 className="text-sm font-semibold tracking-tight text-[#F5F5F7]">
                Recent Study Rooms
              </h2>
              <span className="font-mono text-[11px] text-[#9E9EA9]">
                {meetings.length} TOTAL
              </span>
            </div>

            {loadingData ? (
              <p className="text-xs font-mono text-[#5E5E69] py-8 text-center">
                Loading rooms...
              </p>
            ) : meetings.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm text-[#9E9EA9]">No sessions recorded yet.</p>
                <p className="text-xs text-[#5E5E69] mt-1">
                  Launch a new study room above to begin.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {meetings.map((m) => (
                  <div
                    key={m._id}
                    className="py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-[#F5F5F7] truncate">{m.title}</p>
                        {m.isActive && (
                          <span className="font-mono text-[10px] uppercase tracking-wider text-[#EF233C]">
                            ● Live
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#5E5E69] mt-0.5 flex items-center gap-2">
                        <span className="font-mono text-[#9E9EA9]">{m.roomCode}</span>
                        {m.subject && <span>· {m.subject}</span>}
                        <span>· {m.participants?.length || 1} members</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => router.push(`/room/${m.roomCode}`)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#1B1B21] hover:bg-[#24242C] border border-white/[0.08] hover:border-white/[0.16] text-xs font-medium text-[#F5F5F7] transition-colors shrink-0"
                    >
                      Re-join
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      <StudioFooter variant="studio" />
    </div>
  );
}
