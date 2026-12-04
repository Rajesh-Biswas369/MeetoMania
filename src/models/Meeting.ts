import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface IMeetingParticipant {
  userId?: Types.ObjectId;
  mateId: string;
  name: string;
  joinedAt: Date;
}

export interface IStudyGoal {
  id: string;
  text: string;
  completed: boolean;
  createdBy: string;
  createdByMateId?: string;
}

export interface IChatMessage {
  id?: string;
  senderName: string;
  senderMateId: string;
  message: string;
  isAiShare?: boolean;
  timestamp: Date;
}

export interface IStudyNote {
  id: string;
  title: string;
  content: string;
  createdBy: string;
  createdAt: Date;
}

export interface IMeeting extends Document {
  roomCode: string;
  title: string;
  subject?: string;
  hostId: Types.ObjectId;
  hostMateId: string;
  isActive: boolean;
  participants: IMeetingParticipant[];
  studyGoals: IStudyGoal[];
  chatHistory: IChatMessage[];
  studyNotes: IStudyNote[];
  whiteboardData: unknown[];
  createdAt: Date;
  updatedAt: Date;
}

const ParticipantSchema = new Schema<IMeetingParticipant>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    mateId: { type: String, required: true },
    name: { type: String, required: true },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const StudyGoalSchema = new Schema<IStudyGoal>(
  {
    id: { type: String, required: true },
    text: { type: String, required: true },
    completed: { type: Boolean, default: false },
    createdBy: { type: String, required: true },
    createdByMateId: { type: String, default: "" },
  },
  { _id: false }
);

const ChatMessageSchema = new Schema<IChatMessage>(
  {
    id: { type: String },
    senderName: { type: String, required: true },
    senderMateId: { type: String, required: true },
    message: { type: String, required: true },
    isAiShare: { type: Boolean, default: false },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const StudyNoteSchema = new Schema<IStudyNote>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    content: { type: String, required: true },
    createdBy: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const MeetingSchema = new Schema<IMeeting>(
  {
    roomCode: { type: String, required: true, unique: true, index: true, lowercase: true },
    title: { type: String, default: "Study Session", trim: true },
    subject: { type: String, default: "", trim: true },
    hostId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    hostMateId: { type: String, required: true, uppercase: true },
    isActive: { type: Boolean, default: true },
    participants: { type: [ParticipantSchema], default: [] },
    studyGoals: { type: [StudyGoalSchema], default: [] },
    chatHistory: { type: [ChatMessageSchema], default: [] },
    studyNotes: { type: [StudyNoteSchema], default: [] },
    whiteboardData: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

export const Meeting: Model<IMeeting> =
  mongoose.models.Meeting || mongoose.model<IMeeting>("Meeting", MeetingSchema);
