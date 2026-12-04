import mongoose, { Schema, Document, Model } from "mongoose";

export interface IRecentContact {
  mateId: string;
  name: string;
  avatar: string;
  lastMetAt: Date;
}

export interface IStudyStats {
  totalFocusMinutes: number;
  completedPomodoros: number;
  sessionsJoined: number;
}

export interface IUser extends Document {
  googleId: string;
  email: string;
  name: string;
  avatar: string;
  mateId: string;
  recentContacts: IRecentContact[];
  studyStats: IStudyStats;
  createdAt: Date;
  updatedAt: Date;
}

const RecentContactSchema = new Schema<IRecentContact>(
  {
    mateId: { type: String, required: true },
    name: { type: String, required: true },
    avatar: { type: String, default: "" },
    lastMetAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const StudyStatsSchema = new Schema<IStudyStats>(
  {
    totalFocusMinutes: { type: Number, default: 0 },
    completedPomodoros: { type: Number, default: 0 },
    sessionsJoined: { type: Number, default: 0 },
  },
  { _id: false }
);

const UserSchema = new Schema<IUser>(
  {
    googleId: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    avatar: { type: String, default: "" },
    mateId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      uppercase: true,
      minlength: 6,
      maxlength: 6,
    },
    recentContacts: { type: [RecentContactSchema], default: [] },
    studyStats: { type: StudyStatsSchema, default: () => ({}) },
  },
  { timestamps: true }
);

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", UserSchema);
