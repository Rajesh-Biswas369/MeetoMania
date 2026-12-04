import type {
  BadmintonState,
  GenericTimerState,
  PomodoroState,
  RoomPeer,
  StageMode,
  StudyGoalItem,
  TableTennisState,
  WhiteboardBackground,
  WhiteboardPage,
  WhiteboardStroke,
} from "../types/socket";

export interface RoomRuntimeState {
  roomCode: string;
  peers: Map<string, RoomPeer>;
  stageMode: StageMode;
  pomodoro: PomodoroState;
  genericTimer: GenericTimerState;
  studyGoals: StudyGoalItem[];
  whiteboardPages: WhiteboardPage[];
  whiteboardStrokes: WhiteboardStroke[];
  whiteboardRedoStack: WhiteboardStroke[];
  whiteboardBg: WhiteboardBackground;
  tableTennis: TableTennisState;
  badminton: BadmintonState;
  timerInterval: ReturnType<typeof setInterval> | null;
  gameInterval: ReturnType<typeof setInterval> | null;
  whiteboardPersistTimeout: ReturnType<typeof setTimeout> | null;
}

export function createInitialTableTennis(): TableTennisState {
  return {
    status: "waiting",
    player1: null,
    player2: null,
    p1Y: 250,
    p2Y: 250,
    p1VY: 0,
    p2VY: 0,
    ballX: 400,
    ballY: 250,
    ballVX: 5.5,
    ballVY: 2.2,
    ballSpin: 0,
    score1: 0,
    score2: 0,
    targetScore: 7,
    winner: null,
    servePauseUntil: 0,
    p1SwingUntil: 0,
    p2SwingUntil: 0,
  };
}

export function createInitialBadminton(): BadmintonState {
  return {
    status: "waiting",
    player1: null,
    player2: null,
    p1: { x: 200, y: 440, vx: 0, vy: 0, swinging: false, swingTimer: 0 },
    p2: { x: 700, y: 440, vx: 0, vy: 0, swinging: false, swingTimer: 0 },
    shuttle: { x: 220, y: 330, vx: 0, vy: 0, lastHitBy: null },
    score1: 0,
    score2: 0,
    targetScore: 11,
    server: 1,
    winner: null,
    pointPauseUntil: 0,
  };
}

const rooms = new Map<string, RoomRuntimeState>();

export function getOrCreateRoom(roomCode: string): RoomRuntimeState {
  const key = roomCode.toLowerCase();
  let room = rooms.get(key);
  if (!room) {
    room = {
      roomCode: key,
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
        gamesLockedInFocus: false,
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
      whiteboardStrokes: [],
      whiteboardRedoStack: [],
      whiteboardBg: "chalkboard",
      tableTennis: createInitialTableTennis(),
      badminton: createInitialBadminton(),
      timerInterval: null,
      gameInterval: null,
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
    if (room.gameInterval) {
      clearInterval(room.gameInterval);
      room.gameInterval = null;
    }
    if (room.whiteboardPersistTimeout) {
      clearTimeout(room.whiteboardPersistTimeout);
      room.whiteboardPersistTimeout = null;
    }
    rooms.delete(key);
  }
}
