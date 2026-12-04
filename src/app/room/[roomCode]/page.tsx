import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { Meeting } from "@/models/Meeting";
import { getFallbackMeeting } from "@/lib/devFallbackStore";
import { MeetingRoomClient } from "@/components/room/MeetingRoomClient";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Study Room",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function RoomPage(context: {
  params: Promise<{ roomCode: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { roomCode } = await context.params;
  const resolvedSearchParams = await context.searchParams;
  const normalized = roomCode.trim().toLowerCase();

  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(resolvedSearchParams ?? {})) {
    if (typeof v === "string") qs.append(k, v);
    else if (Array.isArray(v)) v.forEach((item) => qs.append(k, item));
  }
  const queryStr = qs.toString();
  const targetPath = `/room/${encodeURIComponent(normalized)}${queryStr ? `?${queryStr}` : ""}`;

  const session = await getServerSession(authOptions);
  if (!session) {
    redirect(`/login?callbackUrl=${encodeURIComponent(targetPath)}`);
  }

  let title = "Study Session";
  let subject = "";
  let hostMateId = "";
  let notFound = false;

  try {
    await connectDB();
    const meeting = await Meeting.findOne({ roomCode: normalized })
      .select("title subject isActive hostMateId")
      .lean();
    if (!meeting) {
      notFound = true;
    } else {
      title = meeting.title || "Study Session";
      subject = meeting.subject || "";
      hostMateId = meeting.hostMateId || "";
    }
  } catch {
    const fallback = getFallbackMeeting(normalized);
    if (fallback) {
      title = fallback.title || "Study Session";
      subject = fallback.subject || "";
      hostMateId = fallback.hostMateId || "";
    }
    notFound = false;
  }

  if (notFound) {
    return (
      <div className="min-h-screen bg-[#070709] text-[#F5F5F7] flex flex-col items-center justify-center px-4 text-center">
        <div className="studio-surface rounded-2xl p-8 max-w-md w-full space-y-4">
          <h1 className="text-xl font-bold text-[#F5F5F7]">Study Room Not Found</h1>
          <p className="text-sm text-[#9E9EA9]">
            No room exists with code <span className="font-mono text-[#F5F5F7]">{normalized}</span>.
          </p>
          <Link
            href="/dashboard"
            className="inline-block px-5 py-2.5 rounded-xl bg-fiery text-sm font-semibold text-white"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <MeetingRoomClient
      roomCode={normalized}
      initialTitle={title}
      initialSubject={subject}
      initialHostMateId={hostMateId}
    />
  );
}
