export interface RoomPeer {
  socketId: string;
  userId: string;
  mateId: string;
  name: string;
  avatar: string;
  micOn: boolean;
  camOn: boolean;
  screenSharing: boolean;
  handRaised: boolean;
}

export interface ChatMessagePayload {
  id: string;
  senderName: string;
  senderMateId: string;
  message: string;
  isAiShare?: boolean;
  timestamp: string;
}

export type StageMode =
  | "none"
  | "whiteboard"
  | "table-tennis"
  | "badminton"
  | "pomodoro"
  | "generic-timer";

export type PomodoroPhase = "work" | "shortBreak" | "longBreak";

export interface PomodoroState {
  phase: PomodoroPhase;
  workMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  isRunning: boolean;
  endTimestamp: number | null;
  remainingMs: number;
  completedCycles: number;
  gamesLockedInFocus: boolean;
}

export interface GenericTimerState {
  mode: "countdown" | "stopwatch";
  isRunning: boolean;
  durationMs: number;
  endTimestamp: number | null;
  remainingMs: number;
  startTimestamp: number | null;
  elapsedMs: number;
}

export interface StudyGoalItem {
  id: string;
  text: string;
  completed: boolean;
  createdBy: string;
}

export type WhiteboardBackground = "chalkboard" | "white" | "math-grid" | "dot-grid";

export type WhiteboardTool =
  | "pen"
  | "highlighter"
  | "eraser"
  | "line"
  | "arrow"
  | "rect"
  | "circle"
  | "text";

export interface Point2D {
  x: number;
  y: number;
}

export interface WhiteboardPage {
  id: string;
  title: string;
}

export interface WhiteboardTextStyle {
  fontFamily?: "sans" | "serif" | "mono";
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  highlightColor?: string;
  align?: "left" | "center" | "right";
  bulletList?: boolean;
  boxWidth?: number;
}

export interface WhiteboardStroke {
  id: string;
  pageId?: string;
  tool: WhiteboardTool;
  color: string;
  width: number;
  points?: Point2D[];
  start?: Point2D;
  end?: Point2D;
  text?: string;
  textStyle?: WhiteboardTextStyle;
  authorMateId: string;
}

export interface GameSeatPlayer {
  socketId: string;
  name: string;
  mateId: string;
}

export interface TableTennisState {
  status: "waiting" | "playing" | "finished";
  player1: GameSeatPlayer | null;
  player2: GameSeatPlayer | null;
  p1Y: number;
  p2Y: number;
  p1VY: number;
  p2VY: number;
  ballX: number;
  ballY: number;
  ballVX: number;
  ballVY: number;
  ballSpin: number;
  score1: number;
  score2: number;
  targetScore: number;
  winner: 1 | 2 | null;
  servePauseUntil: number;
  p1SwingUntil?: number;
  p2SwingUntil?: number;
}

export interface BadmintonPlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  swinging: boolean;
  swingTimer: number;
}

export interface BadmintonState {
  status: "waiting" | "playing" | "finished";
  player1: GameSeatPlayer | null;
  player2: GameSeatPlayer | null;
  p1: BadmintonPlayerState;
  p2: BadmintonPlayerState;
  shuttle: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    lastHitBy: 1 | 2 | null;
  };
  score1: number;
  score2: number;
  targetScore: number;
  server: 1 | 2;
  winner: 1 | 2 | null;
  pointPauseUntil: number;
}

export interface LiveInvitePayload {
  _id: string;
  roomCode: string;
  meetingTitle: string;
  fromName: string;
  fromMateId: string;
  toMateId: string;
  status: string;
  createdAt: string | Date;
}
