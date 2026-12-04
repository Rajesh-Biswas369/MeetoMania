import { generateRoomCode, generateUniqueMateId } from "@/lib/mateId";

export interface FallbackUser {
  id: string;
  email: string;
  name: string;
  avatar: string;
  mateId: string;
  studyStats: {
    totalFocusMinutes: number;
    completedPomodoros: number;
    sessionsJoined: number;
  };
}

export interface FallbackMeeting {
  _id: string;
  roomCode: string;
  title: string;
  subject: string;
  hostId: string;
  hostMateId: string;
  isActive: boolean;
  participants: { mateId: string; name: string; joinedAt: string }[];
  studyGoals: { id: string; text: string; completed: boolean; createdBy: string }[];
  chatHistory: {
    id?: string;
    senderName: string;
    senderMateId: string;
    message: string;
    isAiShare?: boolean;
    timestamp: string;
  }[];
  studyNotes: {
    id: string;
    title: string;
    content: string;
    createdBy: string;
    createdAt: string;
  }[];
  whiteboardData: unknown[];
  createdAt: string;
  updatedAt: string;
}

export interface FallbackInvite {
  _id: string;
  roomCode: string;
  meetingTitle: string;
  fromUserId: string;
  fromName: string;
  fromMateId: string;
  toMateId: string;
  status: "pending" | "accepted" | "declined" | "expired";
  createdAt: string;
}

declare global {
  // eslint-disable-next-line no-var
  var _meetmateFallbackStore:
    | {
        usersByEmail: Map<string, FallbackUser>;
        meetingsByCode: Map<string, FallbackMeeting>;
        invites: FallbackInvite[];
      }
    | undefined;
}

const store =
  global._meetmateFallbackStore ??
  (global._meetmateFallbackStore = {
    usersByEmail: new Map<string, FallbackUser>(),
    meetingsByCode: new Map<string, FallbackMeeting>(),
    invites: [] as FallbackInvite[],
  });

export async function getOrCreateFallbackUser(
  email: string,
  name = "Meet-O-Mania Scholar"
): Promise<FallbackUser> {
  const normalizedEmail = email.toLowerCase().trim();
  const existing = store.usersByEmail.get(normalizedEmail);
  if (existing) return existing;

  const mateId = await generateUniqueMateId(async (candidate) => {
    for (const u of store.usersByEmail.values()) {
      if (u.mateId === candidate) return true;
    }
    return false;
  });

  const user: FallbackUser = {
    id: `local-${normalizedEmail.replace(/[^a-z0-9]/g, "")}`,
    email: normalizedEmail,
    name,
    avatar: "",
    mateId,
    studyStats: {
      totalFocusMinutes: 0,
      completedPomodoros: 0,
      sessionsJoined: 0,
    },
  };
  store.usersByEmail.set(normalizedEmail, user);
  return user;
}

export function getFallbackUserByMateId(mateId: string): FallbackUser | undefined {
  const target = mateId.toUpperCase();
  for (const u of store.usersByEmail.values()) {
    if (u.mateId === target) return u;
  }
  return undefined;
}

export function listFallbackMeetings(mateId: string): FallbackMeeting[] {
  const results: FallbackMeeting[] = [];
  for (const m of store.meetingsByCode.values()) {
    if (
      m.hostMateId === mateId ||
      m.participants.some((p) => p.mateId === mateId)
    ) {
      results.push(m);
    }
  }
  return results.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function createFallbackMeeting(params: {
  title: string;
  subject: string;
  hostId: string;
  hostMateId: string;
  hostName: string;
}): FallbackMeeting {
  let roomCode = generateRoomCode();
  while (store.meetingsByCode.has(roomCode)) {
    roomCode = generateRoomCode();
  }
  const now = new Date().toISOString();
  const meeting: FallbackMeeting = {
    _id: `m-${Date.now()}`,
    roomCode,
    title: params.title || "Study Session",
    subject: params.subject || "",
    hostId: params.hostId,
    hostMateId: params.hostMateId,
    isActive: true,
    participants: [
      { mateId: params.hostMateId, name: params.hostName, joinedAt: now },
    ],
    studyGoals: [],
    chatHistory: [],
    studyNotes: [],
    whiteboardData: [],
    createdAt: now,
    updatedAt: now,
  };
  store.meetingsByCode.set(roomCode, meeting);

  for (const u of store.usersByEmail.values()) {
    if (u.mateId === params.hostMateId) {
      u.studyStats.sessionsJoined += 1;
    }
  }

  return meeting;
}

export function getFallbackMeeting(roomCode: string): FallbackMeeting | undefined {
  return store.meetingsByCode.get(roomCode.toLowerCase());
}

export function listFallbackInvites(toMateId: string): FallbackInvite[] {
  const target = toMateId.toUpperCase();
  return store.invites.filter(
    (i) => i.toMateId === target && i.status === "pending"
  );
}

export function createFallbackInvite(
  invite: Omit<FallbackInvite, "_id" | "createdAt" | "status">
): FallbackInvite {
  const created: FallbackInvite = {
    ...invite,
    _id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  store.invites.unshift(created);
  return created;
}

export function updateFallbackInvite(
  inviteId: string,
  toMateId: string,
  status: "accepted" | "declined"
): FallbackInvite | null {
  const target = store.invites.find(
    (i) => i._id === inviteId && i.toMateId === toMateId.toUpperCase()
  );
  if (!target) return null;
  target.status = status;
  return target;
}
