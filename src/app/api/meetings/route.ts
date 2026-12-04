import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { Meeting } from "@/models/Meeting";
import { User } from "@/models/User";
import { generateRoomCode } from "@/lib/mateId";
import {
  createFallbackMeeting,
  getOrCreateFallbackUser,
  listFallbackMeetings,
} from "@/lib/devFallbackStore";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
      await connectDB();
      const [user, meetings] = await Promise.all([
        User.findById(session.user.id).select("studyStats recentContacts mateId").lean(),
        Meeting.find({
          $or: [
            { hostId: session.user.id },
            { "participants.mateId": session.user.mateId },
          ],
        })
          .sort({ updatedAt: -1 })
          .limit(10)
          .select("roomCode title subject hostMateId isActive participants studyGoals updatedAt createdAt")
          .lean(),
      ]);

      return NextResponse.json({
        studyStats: user?.studyStats ?? {
          totalFocusMinutes: 0,
          completedPomodoros: 0,
          sessionsJoined: 0,
        },
        recentContacts: user?.recentContacts ?? [],
        meetings,
      });
    } catch {
      const fallbackUser = await getOrCreateFallbackUser(
        session.user.email,
        session.user.name
      );
      return NextResponse.json({
        studyStats: fallbackUser.studyStats,
        recentContacts: [],
        meetings: listFallbackMeetings(session.user.mateId),
        fallbackMode: true,
      });
    }
  } catch (error) {
    console.error("[GET /api/meetings]", error);
    return NextResponse.json({ error: "Failed to load meetings" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id || !session.user.mateId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const rawTitle = typeof body.title === "string" ? body.title.trim() : "";
    const rawSubject = typeof body.subject === "string" ? body.subject.trim() : "";

    try {
      await connectDB();

      let roomCode = generateRoomCode();
      for (let i = 0; i < 10; i++) {
        const exists = await Meeting.exists({ roomCode });
        if (!exists) break;
        roomCode = generateRoomCode();
      }

      const meeting = await Meeting.create({
        roomCode,
        title: rawTitle || "Study Session",
        subject: rawSubject,
        hostId: session.user.id,
        hostMateId: session.user.mateId,
        isActive: true,
        participants: [
          {
            userId: session.user.id,
            mateId: session.user.mateId,
            name: session.user.name,
            joinedAt: new Date(),
          },
        ],
      });

      await User.findByIdAndUpdate(session.user.id, {
        $inc: { "studyStats.sessionsJoined": 1 },
      });

      return NextResponse.json({ meeting }, { status: 201 });
    } catch {
      const meeting = createFallbackMeeting({
        title: rawTitle || "Study Session",
        subject: rawSubject,
        hostId: session.user.id,
        hostMateId: session.user.mateId,
        hostName: session.user.name,
      });
      return NextResponse.json({ meeting, fallbackMode: true }, { status: 201 });
    }
  } catch (error) {
    console.error("[POST /api/meetings]", error);
    return NextResponse.json({ error: "Failed to create study session" }, { status: 500 });
  }
}
