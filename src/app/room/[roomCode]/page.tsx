import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { Meeting } from "@/models/Meeting";
import { getFallbackMeeting } from "@/lib/devFallbackStore";
import { MeetingRoomClient } from "@/components/room/MeetingRoomClient";
import Link from "next/link";

export default async function RoomPage(context: {
  params: Promise<{ roomCode: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/login");
  }

  const { roomCode } = await context.params;
  const normalized = roomCode.trim().toLowerCase();

  let title = "Study Session";
  let subject = "";
  let notFound = false;

  try {
    await connectDB();
    const meeting = await Meeting.findOne({ roomCode: normalized })
      .select("title subject isActive")
      .lean();
    if (!meeting) {
      notFound = true;
    } else {
      title = meeting.title || "Study Session";
      subject = meeting.subject || "";
    }
  } catch {
    const fallback = getFallbackMeeting(normalized);
    if (fallback) {
      title = fallback.title || "Study Session";
      subject = fallback.subject || "";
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
    />
  );
}
