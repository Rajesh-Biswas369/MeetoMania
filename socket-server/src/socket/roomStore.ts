import type {
  GenericTimerState,
  PomodoroState,
  RoomPeer,
  StageMode,
  StudyGoalItem,
  WhiteboardBackground,
  WhiteboardPage,
  WhiteboardStroke,
  WhiteboardWriteRequest,
} from "../types/socket";

export interface RoomRuntimeState {
  roomCode: string;
  hostMateId: string;
  peers: Map<string, RoomPeer>;
  stageMode: StageMode;
  pomodoro: PomodoroState;
  genericTimer: GenericTimerState;
  studyGoals: StudyGoalItem[];
  whiteboardPages: WhiteboardPage[];
  whiteboardActivePageId: string;
  whiteboardStrokes: WhiteboardStroke[];
  whiteboardRedoStack: WhiteboardStroke[];
  whiteboardBg: WhiteboardBackground;
  whiteboardWriters: Set<string>;
  whiteboardWriteRequests: Map<string, WhiteboardWriteRequest>;
  timerInterval: ReturnType<typeof setInterval> | null;
  whiteboardPersistTimeout: ReturnType<typeof setTimeout> | null;
}

const rooms = new Map<string, RoomRuntimeState>();

export function getOrCreateRoom(roomCode: string): RoomRuntimeState {
  const key = roomCode.toLowerCase();
  let room = rooms.get(key);
  if (!room) {
    room = {
      roomCode: key,
      hostMateId: "",
      peers: new Map(),
      stageMode: "none",
      pomodoro: {
        phase: "work",
        workMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        isRunning: false,
        endTimestamp: null,
        remainingMs: 25 * 60 * 1000,
        completedCycles: 0,
      },
      genericTimer: {
        mode: "countdown",
        isRunning: false,
        durationMs: 10 * 60 * 1000,
        endTimestamp: null,
        remainingMs: 10 * 60 * 1000,
        startTimestamp: null,
        elapsedMs: 0,
      },
      studyGoals: [],
      whiteboardPages: [{ id: "page-1", title: "Page 1" }],
      whiteboardActivePageId: "page-1",
      whiteboardStrokes: [],
      whiteboardRedoStack: [],
      whiteboardBg: "chalkboard",
      whiteboardWriters: new Set(),
      whiteboardWriteRequests: new Map(),
      timerInterval: null,
      whiteboardPersistTimeout: null,
    };
    rooms.set(key, room);
  }
  return room;
}

export function getRoom(roomCode: string): RoomRuntimeState | undefined {
  return rooms.get(roomCode.toLowerCase());
}

export function cleanupRoomIfEmpty(roomCode: string): void {
  const key = roomCode.toLowerCase();
  const room = rooms.get(key);
  if (!room) return;
  if (room.peers.size === 0) {
    if (room.timerInterval) {
      clearInterval(room.timerInterval);
      room.timerInterval = null;
    }
    if (room.whiteboardPersistTimeout) {
      clearTimeout(room.whiteboardPersistTimeout);
      room.whiteboardPersistTimeout = null;
    }
    rooms.delete(key);
  }
}
