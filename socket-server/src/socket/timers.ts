import type { Server, Socket } from "socket.io";
import { connectDB } from "../lib/mongodb";
import { Meeting } from "../models/Meeting";
import { User } from "../models/User";
import { getRoom, type RoomRuntimeState } from "./roomStore";
import type { PomodoroPhase, StageMode } from "../types/socket";

function castStage(io: Server, room: RoomRuntimeState, mode: StageMode): void {
  if (room.stageMode !== mode) {
    room.stageMode = mode;
    io.to(`room:${room.roomCode}`).emit("room:stage-changed", {
      stageMode: mode,
    });
  }
}

function getPhaseDurationMs(room: RoomRuntimeState, phase: PomodoroPhase): number {
  if (phase === "work") return room.pomodoro.workMinutes * 60 * 1000;
  if (phase === "shortBreak") return room.pomodoro.shortBreakMinutes * 60 * 1000;
  return room.pomodoro.longBreakMinutes * 60 * 1000;
}

function ensureTimerMonitor(io: Server, room: RoomRuntimeState): void {
  if (room.timerInterval) return;

  room.timerInterval = setInterval(async () => {
    const now = Date.now();
    let anyActive = false;

    if (room.pomodoro.isRunning && room.pomodoro.endTimestamp !== null) {
      anyActive = true;
      if (now >= room.pomodoro.endTimestamp) {
        const finishedPhase = room.pomodoro.phase;
        if (finishedPhase === "work") {
          room.pomodoro.completedCycles += 1;
          const focusMinutes = room.pomodoro.workMinutes;
          const mateIds = Array.from(room.peers.values()).map((p) => p.mateId);
          if (mateIds.length > 0) {
            connectDB()
              .then(() =>
                User.updateMany(
                  { mateId: { $in: mateIds } },
                  {
                    $inc: {
                      "studyStats.completedPomodoros": 1,
                      "studyStats.totalFocusMinutes": focusMinutes,
                    },
                  }
                )
              )
              .catch((err) => console.error("[Pomodoro stats update]", err));
          }
          const nextPhase: PomodoroPhase =
            room.pomodoro.completedCycles % 4 === 0 ? "longBreak" : "shortBreak";
          room.pomodoro.phase = nextPhase;
        } else {
          room.pomodoro.phase = "work";
        }

        const nextDuration = getPhaseDurationMs(room, room.pomodoro.phase);
        room.pomodoro.isRunning = true;
        room.pomodoro.endTimestamp = now + nextDuration;
        room.pomodoro.remainingMs = nextDuration;

        io.to(`room:${room.roomCode}`).emit("pomodoro:state", room.pomodoro);
        io.to(`room:${room.roomCode}`).emit("pomodoro:phase-changed", {
          previousPhase: finishedPhase,
          newPhase: room.pomodoro.phase,
          completedCycles: room.pomodoro.completedCycles,
        });
      }
    }

    if (
      room.genericTimer.mode === "countdown" &&
      room.genericTimer.isRunning &&
      room.genericTimer.endTimestamp !== null
    ) {
      anyActive = true;
      if (now >= room.genericTimer.endTimestamp) {
        room.genericTimer.isRunning = false;
        room.genericTimer.endTimestamp = null;
        room.genericTimer.remainingMs = 0;
        io.to(`room:${room.roomCode}`).emit("generic-timer:state", room.genericTimer);
        io.to(`room:${room.roomCode}`).emit("generic-timer:completed");
      }
    }

    if (!anyActive && room.timerInterval) {
      clearInterval(room.timerInterval);
      room.timerInterval = null;
    }
  }, 500);
}

async function persistStudyGoals(room: RoomRuntimeState): Promise<void> {
  try {
    await connectDB();
    await Meeting.updateOne(
      { roomCode: room.roomCode },
      { $set: { studyGoals: room.studyGoals } }
    );
  } catch (err) {
    console.error("[timers persistStudyGoals]", err);
  }
}

export function registerTimerHandlers(io: Server, socket: Socket): void {
  socket.on("pomodoro:start", (payload: { roomCode: string }) => {
    const room = getRoom(payload.roomCode);
    if (!room) return;
    castStage(io, room, "pomodoro");
    if (room.pomodoro.isRunning) return;
    const ms =
      room.pomodoro.remainingMs > 0
        ? room.pomodoro.remainingMs
        : getPhaseDurationMs(room, room.pomodoro.phase);
    room.pomodoro.isRunning = true;
    room.pomodoro.endTimestamp = Date.now() + ms;
    room.pomodoro.remainingMs = ms;
    ensureTimerMonitor(io, room);
    io.to(`room:${room.roomCode}`).emit("pomodoro:state", room.pomodoro);
  });

  socket.on("pomodoro:pause", (payload: { roomCode: string }) => {
    const room = getRoom(payload.roomCode);
    if (!room || !room.pomodoro.isRunning) return;
    room.pomodoro.remainingMs = Math.max(
      0,
      (room.pomodoro.endTimestamp ?? Date.now()) - Date.now()
    );
    room.pomodoro.isRunning = false;
    room.pomodoro.endTimestamp = null;
    io.to(`room:${room.roomCode}`).emit("pomodoro:state", room.pomodoro);
  });

  socket.on("pomodoro:stop", (payload: { roomCode: string }) => {
    const room = getRoom(payload.roomCode);
    if (!room) return;
    castStage(io, room, "pomodoro");
    room.pomodoro.isRunning = false;
    room.pomodoro.endTimestamp = null;
    room.pomodoro.phase = "work";
    room.pomodoro.remainingMs = getPhaseDurationMs(room, "work");
    io.to(`room:${room.roomCode}`).emit("pomodoro:state", room.pomodoro);
  });

  socket.on(
    "pomodoro:reset",
    (payload: { roomCode: string; phase?: PomodoroPhase }) => {
      const room = getRoom(payload.roomCode);
      if (!room) return;
      castStage(io, room, "pomodoro");
      if (payload.phase) room.pomodoro.phase = payload.phase;
      room.pomodoro.isRunning = false;
      room.pomodoro.endTimestamp = null;
      room.pomodoro.remainingMs = getPhaseDurationMs(room, room.pomodoro.phase);
      io.to(`room:${room.roomCode}`).emit("pomodoro:state", room.pomodoro);
    }
  );

  socket.on(
    "pomodoro:configure",
    (payload: {
      roomCode: string;
      workMinutes?: number;
      shortBreakMinutes?: number;
      longBreakMinutes?: number;
    }) => {
      const room = getRoom(payload.roomCode);
      if (!room) return;
      castStage(io, room, "pomodoro");
      if (typeof payload.workMinutes === "number" && payload.workMinutes >= 1 && payload.workMinutes <= 120) {
        room.pomodoro.workMinutes = Math.round(payload.workMinutes);
      }
      if (
        typeof payload.shortBreakMinutes === "number" &&
        payload.shortBreakMinutes >= 1 &&
        payload.shortBreakMinutes <= 60
      ) {
        room.pomodoro.shortBreakMinutes = Math.round(payload.shortBreakMinutes);
      }
      if (
        typeof payload.longBreakMinutes === "number" &&
        payload.longBreakMinutes >= 1 &&
        payload.longBreakMinutes <= 90
      ) {
        room.pomodoro.longBreakMinutes = Math.round(payload.longBreakMinutes);
      }
      if (!room.pomodoro.isRunning) {
        room.pomodoro.remainingMs = getPhaseDurationMs(room, room.pomodoro.phase);
      }
      io.to(`room:${room.roomCode}`).emit("pomodoro:state", room.pomodoro);
    }
  );

  socket.on(
    "generic-timer:configure",
    (payload: {
      roomCode: string;
      mode: "countdown" | "stopwatch";
      durationMs?: number;
    }) => {
      const room = getRoom(payload.roomCode);
      if (!room) return;
      castStage(io, room, "generic-timer");
      room.genericTimer.mode = payload.mode;
      room.genericTimer.isRunning = false;
      room.genericTimer.endTimestamp = null;
      room.genericTimer.startTimestamp = null;
      if (payload.mode === "countdown") {
        const dur =
          typeof payload.durationMs === "number" && payload.durationMs > 0
            ? payload.durationMs
            : room.genericTimer.durationMs;
        room.genericTimer.durationMs = dur;
        room.genericTimer.remainingMs = dur;
      } else {
        room.genericTimer.elapsedMs = 0;
      }
      io.to(`room:${room.roomCode}`).emit("generic-timer:state", room.genericTimer);
    }
  );

  socket.on("generic-timer:start", (payload: { roomCode: string }) => {
    const room = getRoom(payload.roomCode);
    if (!room) return;
    castStage(io, room, "generic-timer");
    if (room.genericTimer.isRunning) return;
    room.genericTimer.isRunning = true;
    if (room.genericTimer.mode === "countdown") {
      const ms =
        room.genericTimer.remainingMs > 0
          ? room.genericTimer.remainingMs
          : room.genericTimer.durationMs;
      room.genericTimer.remainingMs = ms;
      room.genericTimer.endTimestamp = Date.now() + ms;
      ensureTimerMonitor(io, room);
    } else {
      room.genericTimer.startTimestamp = Date.now() - room.genericTimer.elapsedMs;
    }
    io.to(`room:${room.roomCode}`).emit("generic-timer:state", room.genericTimer);
  });

  socket.on("generic-timer:pause", (payload: { roomCode: string }) => {
    const room = getRoom(payload.roomCode);
    if (!room || !room.genericTimer.isRunning) return;
    room.genericTimer.isRunning = false;
    if (room.genericTimer.mode === "countdown") {
      room.genericTimer.remainingMs = Math.max(
        0,
        (room.genericTimer.endTimestamp ?? Date.now()) - Date.now()
      );
      room.genericTimer.endTimestamp = null;
    } else {
      room.genericTimer.elapsedMs = Math.max(
        0,
        Date.now() - (room.genericTimer.startTimestamp ?? Date.now())
      );
      room.genericTimer.startTimestamp = null;
    }
    io.to(`room:${room.roomCode}`).emit("generic-timer:state", room.genericTimer);
  });

  socket.on("generic-timer:reset", (payload: { roomCode: string }) => {
    const room = getRoom(payload.roomCode);
    if (!room) return;
    castStage(io, room, "generic-timer");
    room.genericTimer.isRunning = false;
    room.genericTimer.endTimestamp = null;
    room.genericTimer.startTimestamp = null;
    room.genericTimer.remainingMs = room.genericTimer.durationMs;
    room.genericTimer.elapsedMs = 0;
    io.to(`room:${room.roomCode}`).emit("generic-timer:state", room.genericTimer);
  });

  socket.on("goals:add", (payload: { roomCode: string; text: string }) => {
    const room = getRoom(payload.roomCode);
    if (!room) return;
    const peer = room.peers.get(socket.id);
    const text = (payload.text ?? "").trim();
    if (!text) return;

    room.studyGoals.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text,
      completed: false,
      createdBy: peer?.name || "Scholar",
      createdByMateId: peer?.mateId || "",
    });
    io.to(`room:${room.roomCode}`).emit("goals:updated", room.studyGoals);
    void persistStudyGoals(room);
  });

  socket.on("goals:toggle", (payload: { roomCode: string; goalId: string }) => {
    const room = getRoom(payload.roomCode);
    if (!room) return;
    const goal = room.studyGoals.find((g) => g.id === payload.goalId);
    if (!goal) return;
    goal.completed = !goal.completed;
    io.to(`room:${room.roomCode}`).emit("goals:updated", room.studyGoals);
    void persistStudyGoals(room);
  });

  socket.on("goals:delete", (payload: { roomCode: string; goalId: string }) => {
    const room = getRoom(payload.roomCode);
    if (!room) return;
    room.studyGoals = room.studyGoals.filter((g) => g.id !== payload.goalId);
    io.to(`room:${room.roomCode}`).emit("goals:updated", room.studyGoals);
    void persistStudyGoals(room);
  });
}
