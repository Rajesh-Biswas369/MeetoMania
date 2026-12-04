import mongoose, { Schema, Document, Model, Types } from "mongoose";

export type InviteStatus = "pending" | "accepted" | "declined" | "expired";

export interface IInvite extends Document {
  roomCode: string;
  meetingTitle: string;
  fromUserId: Types.ObjectId;
  fromName: string;
  fromMateId: string;
  toMateId: string;
  status: InviteStatus;
  createdAt: Date;
}

const InviteSchema = new Schema<IInvite>({
  roomCode: { type: String, required: true, index: true, lowercase: true },
  meetingTitle: { type: String, required: true, default: "Study Session" },
  fromUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  fromName: { type: String, required: true },
  fromMateId: { type: String, required: true, uppercase: true },
  toMateId: { type: String, required: true, index: true, uppercase: true },
  status: {
    type: String,
    enum: ["pending", "accepted", "declined", "expired"],
    default: "pending",
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 86400, // MongoDB TTL index: 24 hours
  },
});

export const Invite: Model<IInvite> =
  mongoose.models.Invite || mongoose.model<IInvite>("Invite", InviteSchema);
