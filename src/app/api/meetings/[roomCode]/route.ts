import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { Meeting } from "@/models/Meeting";
import { User } from "@/models/User";
import { getFallbackMeeting } from "@/lib/devFallbackStore";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ roomCode: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { roomCode } = await context.params;
    const normalized = roomCode.trim().toLowerCase();

    try {
      await connectDB();
      const meeting = await Meeting.findOne({ roomCode: normalized }).lean();
      if (!meeting) {
        return NextResponse.json({ error: "Meeting room not found" }, { status: 404 });
      }
      return NextResponse.json({ meeting });
    } catch {
      const fallback = getFallbackMeeting(normalized);
      if (!fallback) {
        return NextResponse.json({ error: "Meeting room not found" }, { status: 404 });
      }
      return NextResponse.json({ meeting: fallback });
    }
  } catch (error) {
    console.error("[GET /api/meetings/[roomCode]]", error);
    return NextResponse.json({ error: "Failed to fetch meeting" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ roomCode: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { roomCode } = await context.params;
    const normalized = roomCode.trim().toLowerCase();
    const body = await req.json().catch(() => ({}));

    try {
      await connectDB();
      const meeting = await Meeting.findOne({ roomCode: normalized });
      if (!meeting) {
        return NextResponse.json({ error: "Meeting room not found" }, { status: 404 });
      }

      if (typeof body.isActive === "boolean" && meeting.hostMateId === session.user.mateId) {
        meeting.isActive = body.isActive;
      }

      if (body.addParticipant) {
        const alreadyIn = meeting.participants.some(
          (p) => p.mateId === session.user.mateId
        );
        if (!alreadyIn) {
          meeting.participants.push({
            userId: session.user.id as unknown as typeof meeting.hostId,
            mateId: session.user.mateId,
            name: session.user.name,
            joinedAt: new Date(),
          });
          await User.findByIdAndUpdate(session.user.id, {
            $inc: { "studyStats.sessionsJoined": 1 },
          });
        }
      }

      if (body.saveNote && typeof body.saveNote.content === "string") {
        meeting.studyNotes.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title:
            typeof body.saveNote.title === "string" && body.saveNote.title.trim()
              ? body.saveNote.title.trim()
              : "Meet Master AI Note",
          content: body.saveNote.content,
          createdBy: session.user.name,
          createdAt: new Date(),
        });
      }

      await meeting.save();
      return NextResponse.json({ meeting });
    } catch {
      const fallback = getFallbackMeeting(normalized);
      if (fallback) {
        if (body.addParticipant) {
          const exists = fallback.participants.some(
            (p) => p.mateId === session.user.mateId
          );
          if (!exists) {
            fallback.participants.push({
              mateId: session.user.mateId,
              name: session.user.name,
              joinedAt: new Date().toISOString(),
            });
          }
        }
        if (body.saveNote && typeof body.saveNote.content === "string") {
          fallback.studyNotes.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            title:
              typeof body.saveNote.title === "string" && body.saveNote.title.trim()
                ? body.saveNote.title.trim()
                : "Meet Master AI Note",
            content: body.saveNote.content,
            createdBy: session.user.name,
            createdAt: new Date().toISOString(),
          });
        }
        return NextResponse.json({ meeting: fallback });
      }
      return NextResponse.json({ ok: true });
    }
  } catch (error) {
    console.error("[PATCH /api/meetings/[roomCode]]", error);
    return NextResponse.json({ error: "Failed to update meeting" }, { status: 500 });
  }
}
