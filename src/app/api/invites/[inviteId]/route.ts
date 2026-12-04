import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { Invite } from "@/models/Invite";
import { updateFallbackInvite } from "@/lib/devFallbackStore";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ inviteId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.mateId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { inviteId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const status = body.status;

    if (status !== "accepted" && status !== "declined") {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    try {
      await connectDB();
      const invite = await Invite.findOneAndUpdate(
        { _id: inviteId, toMateId: session.user.mateId },
        { status },
        { new: true }
      ).lean();

      if (!invite) {
        return NextResponse.json({ error: "Invite not found" }, { status: 404 });
      }

      return NextResponse.json({ invite });
    } catch {
      const invite = updateFallbackInvite(inviteId, session.user.mateId, status);
      if (!invite) {
        return NextResponse.json({ error: "Invite not found" }, { status: 404 });
      }
      return NextResponse.json({ invite });
    }
  } catch (error) {
    console.error("[PATCH /api/invites/[inviteId]]", error);
    return NextResponse.json({ error: "Failed to update invite" }, { status: 500 });
  }
}
