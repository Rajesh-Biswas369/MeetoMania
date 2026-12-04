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
  createdByMateId?: string;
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

export interface WhiteboardLiveUpdate {
  action: "start" | "append" | "shape" | "end";
  strokeId: string;
  pageId: string;
  authorMateId: string;
  tool?: WhiteboardTool;
  color?: string;
  width?: number;
  points?: Point2D[];
  start?: Point2D;
  end?: Point2D;
}

export interface WhiteboardWriteRequest {
  mateId: string;
  name: string;
  requestedAt: string;
}

export interface WhiteboardPermissionsPayload {
  hostMateId: string;
  writers: string[];
  requests: WhiteboardWriteRequest[];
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
