import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { Invite } from "@/models/Invite";
import { Meeting } from "@/models/Meeting";
import { User } from "@/models/User";
import { isValidMateId, normalizeMateId } from "@/lib/mateId";
import {
  createFallbackInvite,
  getFallbackMeeting,
  getFallbackUserByMateId,
  listFallbackInvites,
} from "@/lib/devFallbackStore";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.mateId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
      await connectDB();
      const invites = await Invite.find({
        toMateId: session.user.mateId,
        status: "pending",
      })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean();

      return NextResponse.json({ invites });
    } catch {
      return NextResponse.json({
        invites: listFallbackInvites(session.user.mateId),
      });
    }
  } catch (error) {
    console.error("[GET /api/invites]", error);
    return NextResponse.json({ error: "Failed to fetch invites" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id || !session.user.mateId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const rawTarget = typeof body.toMateId === "string" ? body.toMateId : "";
    const toMateId = normalizeMateId(rawTarget);
    const roomCode = typeof body.roomCode === "string" ? body.roomCode.trim().toLowerCase() : "";

    if (!isValidMateId(toMateId)) {
      return NextResponse.json(
        { error: "Please enter a valid 6-character MM ID (excluding 0, O, 1, I, L)." },
        { status: 400 }
      );
    }

    if (toMateId === session.user.mateId) {
      return NextResponse.json(
        { error: "You cannot invite yourself to your own room." },
        { status: 400 }
      );
    }

    if (!roomCode) {
      return NextResponse.json({ error: "Room code is required." }, { status: 400 });
    }

    const emitLiveInvite = async (invitePayload: unknown) => {
      const io = (globalThis as Record<string, unknown>).__meetmateIo as
        | { to: (room: string) => { emit: (event: string, payload: unknown) => void } }
        | undefined;
      if (io) {
        io.to(`user:${toMateId}`).emit("invite:received", invitePayload);
        return;
      }

      const socketServerUrl = (
        process.env.SOCKET_SERVER_URL ||
        process.env.NEXT_PUBLIC_SOCKET_URL ||
        "http://localhost:4000"
      )
        .trim()
        .replace(/\/+$/, "");

      try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        const secret = process.env.SOCKET_INTERNAL_SECRET?.trim();
        if (secret) {
          headers["x-internal-secret"] = secret;
        }
        await fetch(`${socketServerUrl}/internal/invite-emit`, {
          method: "POST",
          headers,
          body: JSON.stringify({ toMateId, invite: invitePayload }),
          signal: AbortSignal.timeout(2500),
        });
      } catch {
        // Recipient will still see pending invites via Dashboard / inbox fetch
      }
    };

    try {
      await connectDB();

      const [targetUser, meeting] = await Promise.all([
        User.findOne({ mateId: toMateId }).select("mateId name avatar").lean(),
        Meeting.findOne({ roomCode }).select("title isActive").lean(),
      ]);

      if (!targetUser) {
        return NextResponse.json(
          { error: `No Meet-O-Mania user found with ID "${toMateId}".` },
          { status: 404 }
        );
      }

      if (!meeting) {
        return NextResponse.json({ error: "Study session room not found." }, { status: 404 });
      }

      const invite = await Invite.create({
        roomCode,
        meetingTitle: meeting.title || "Study Session",
        fromUserId: session.user.id,
        fromName: session.user.name,
        fromMateId: session.user.mateId,
        toMateId,
        status: "pending",
      });

      await emitLiveInvite({
        _id: invite._id.toString(),
        roomCode: invite.roomCode,
        meetingTitle: invite.meetingTitle,
        fromName: invite.fromName,
        fromMateId: invite.fromMateId,
        toMateId: invite.toMateId,
        status: invite.status,
        createdAt: invite.createdAt,
      });

      return NextResponse.json(
        {
          invite,
          targetUser: { name: targetUser.name, mateId: targetUser.mateId },
        },
        { status: 201 }
      );
    } catch {
      const targetUser = getFallbackUserByMateId(toMateId);
      const meeting = getFallbackMeeting(roomCode);
      if (!targetUser) {
        return NextResponse.json(
          { error: `No Meet-O-Mania user found with ID "${toMateId}".` },
          { status: 404 }
        );
      }
      const invite = createFallbackInvite({
        roomCode,
        meetingTitle: meeting?.title || "Study Session",
        fromUserId: session.user.id,
        fromName: session.user.name,
        fromMateId: session.user.mateId,
        toMateId,
      });

      await emitLiveInvite(invite);

      return NextResponse.json(
        {
          invite,
          targetUser: { name: targetUser.name, mateId: targetUser.mateId },
        },
        { status: 201 }
      );
    }
  } catch (error) {
    console.error("[POST /api/invites]", error);
    return NextResponse.json({ error: "Failed to send invite" }, { status: 500 });
  }
}
