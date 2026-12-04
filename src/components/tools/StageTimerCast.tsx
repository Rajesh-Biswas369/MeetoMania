"use client";

import React, { useEffect, useState } from "react";
import type {
  GenericTimerState,
  PomodoroPhase,
  PomodoroState,
  StageMode,
  StudyGoalItem,
} from "@/types/socket";
import { AnimatedBackground } from "@/components/ui/animated-background";
import { CircularTimerRing } from "@/components/ui/circular-timer-ring";
import {
  CheckSquare,
  Lock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings2,
  Square,
  Trash2,
  Unlock,
  X,
} from "lucide-react";

interface StageTimerCastProps {
  mode: "pomodoro" | "generic-timer";
  pomodoro: PomodoroState;
  genericTimer: GenericTimerState;
  goals: StudyGoalItem[];
  onPomodoroStart: () => void;
  onPomodoroPause: () => void;
  onPomodoroReset: (phase?: PomodoroPhase) => void;
  onPomodoroConfigure: (cfg: {
    workMinutes?: number;
    shortBreakMinutes?: number;
    longBreakMinutes?: number;
    gamesLockedInFocus?: boolean;
  }) => void;
  onAddGoal: (text: string) => void;
  onToggleGoal: (goalId: string) => void;
  onDeleteGoal: (goalId: string) => void;
  onGenericConfigure: (mode: "countdown" | "stopwatch", durationMs?: number) => void;
  onGenericStart: () => void;
  onGenericPause: () => void;
  onGenericReset: () => void;
  onLaunchGame: (game: StageMode) => void;
  onExitStage: () => void;
}

export function StageTimerCast({
  mode,
  pomodoro,
  genericTimer,
  goals,
  onPomodoroStart,
  onPomodoroPause,
  onPomodoroReset,
  onPomodoroConfigure,
  onAddGoal,
  onToggleGoal,
  onDeleteGoal,
  onGenericConfigure,
  onGenericStart,
  onGenericPause,
  onGenericReset,
  onLaunchGame,
  onExitStage,
}: StageTimerCastProps) {
  const [pomoMs, setPomoMs] = useState(pomodoro.remainingMs);
  const [genMs, setGenMs] = useState(
    genericTimer.mode === "countdown" ? genericTimer.remainingMs : genericTimer.elapsedMs
  );

  const [showConfig, setShowConfig] = useState(false);
  const [goalInput, setGoalInput] = useState("");
  const [workMin, setWorkMin] = useState(pomodoro.workMinutes);
  const [shortMin, setShortMin] = useState(pomodoro.shortBreakMinutes);
  const [longMin, setLongMin] = useState(pomodoro.longBreakMinutes);

  const [customH, setCustomH] = useState(0);
  const [customM, setCustomM] = useState(15);
  const [customS, setCustomS] = useState(0);

  useEffect(() => {
    setWorkMin(pomodoro.workMinutes);
    setShortMin(pomodoro.shortBreakMinutes);
    setLongMin(pomodoro.longBreakMinutes);
  }, [pomodoro.workMinutes, pomodoro.shortBreakMinutes, pomodoro.longBreakMinutes]);

  useEffect(() => {
    const sync = () => {
      if (pomodoro.isRunning && pomodoro.endTimestamp !== null) {
        setPomoMs(Math.max(0, pomodoro.endTimestamp - Date.now()));
      } else {
        setPomoMs(pomodoro.remainingMs);
      }
    };
    sync();
    if (!pomodoro.isRunning) return;
    const id = setInterval(sync, 200);
    return () => clearInterval(id);
  }, [pomodoro.isRunning, pomodoro.endTimestamp, pomodoro.remainingMs]);

  useEffect(() => {
    const sync = () => {
      if (genericTimer.mode === "countdown") {
        if (genericTimer.isRunning && genericTimer.endTimestamp !== null) {
          setGenMs(Math.max(0, genericTimer.endTimestamp - Date.now()));
        } else {
          setGenMs(genericTimer.remainingMs);
        }
      } else {
        if (genericTimer.isRunning && genericTimer.startTimestamp !== null) {
          setGenMs(Math.max(0, Date.now() - genericTimer.startTimestamp));
        } else {
          setGenMs(genericTimer.elapsedMs);
        }
      }
    };
    sync();
    if (!genericTimer.isRunning) return;
    const id = setInterval(sync, 200);
    return () => clearInterval(id);
  }, [genericTimer]);

  if (mode === "pomodoro") {
    const isBreak = pomodoro.phase !== "work";
    const totalSec = Math.max(0, Math.ceil(pomoMs / 1000));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;

    const totalMs =
      (pomodoro.phase === "work"
        ? pomodoro.workMinutes
        : pomodoro.phase === "shortBreak"
        ? pomodoro.shortBreakMinutes
        : pomodoro.longBreakMinutes) *
      60 *
      1000;
    const progressPct =
      totalMs > 0 ? Math.min(100, Math.max(0, ((totalMs - pomoMs) / totalMs) * 100)) : 0;

    return (
      <div className="w-full h-full rounded-xl bg-[#0E0E11] border border-white/[0.08] shadow-surface-inset flex flex-col overflow-hidden">
        <div className="px-5 py-3 border-b border-white/[0.06] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`w-2 h-2 rounded-full ${
                isBreak ? "bg-[#FACC15]" : "bg-[#EF233C]"
              } ${pomodoro.isRunning ? "animate-ping" : ""}`}
            />
            <span
              className={`font-mono text-[11px] uppercase tracking-[0.2em] font-semibold ${
                isBreak ? "text-[#FACC15]" : "text-[#EF233C]"
              }`}
            >
              {pomodoro.phase === "work"
                ? "FOCUS MODE"
                : pomodoro.phase === "shortBreak"
                ? "SHORT BREAK"
                : "LONG BREAK"}
            </span>
            <span className="font-mono text-[11px] text-[#5E5E69]">
              CYCLE {String(pomodoro.completedCycles).padStart(2, "0")}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onPomodoroConfigure({ gamesLockedInFocus: !pomodoro.gamesLockedInFocus })
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#141418] border border-white/[0.08] text-[11px] text-[#9E9EA9] hover:text-[#F5F5F7] transition-colors"
              title="Toggle game lock during Focus"
            >
              {pomodoro.gamesLockedInFocus ? (
                <Lock className="w-3 h-3 text-[#FACC15]" />
              ) : (
                <Unlock className="w-3 h-3 text-[#5E5E69]" />
              )}
              <span className="hidden sm:inline">
                {pomodoro.gamesLockedInFocus ? "Games Locked" : "Games Open"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShowConfig((v) => !v)}
              className="p-1.5 rounded-lg text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21]"
              title="Configure Pomodoro"
              aria-label="Configure Pomodoro"
            >
              <Settings2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onExitStage}
              className="p-1.5 rounded-lg text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21]"
              title="Minimize to HUD pill"
              aria-label="Close Pomodoro Stage"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-6 flex flex-col items-center justify-center gap-6">
          {/* Animated Phase Switcher */}
          <div className="inline-flex p-1 rounded-xl bg-[#141418] border border-white/[0.08]">
            <AnimatedBackground
              defaultValue={pomodoro.phase}
              onValueChange={(val) => {
                if (val === "work" || val === "shortBreak" || val === "longBreak") {
                  onPomodoroReset(val);
                }
              }}
              className={isBreak ? "bg-[#FACC15]" : "bg-fiery"}
            >
              <button
                type="button"
                data-id="work"
                className="px-3.5 py-1.5 text-xs font-medium text-[#9E9EA9] data-[checked=true]:text-white"
              >
                Focus
              </button>
              <button
                type="button"
                data-id="shortBreak"
                className="px-3.5 py-1.5 text-xs font-medium text-[#9E9EA9] data-[checked=true]:text-[#070709] data-[checked=true]:font-semibold"
              >
                Short Break
              </button>
              <button
                type="button"
                data-id="longBreak"
                className="px-3.5 py-1.5 text-xs font-medium text-[#9E9EA9] data-[checked=true]:text-[#070709] data-[checked=true]:font-semibold"
              >
                Long Break
              </button>
            </AnimatedBackground>
          </div>

          {/* Crisp Static Monospace Countdown inside Circular Ring */}
          <div className="flex flex-col items-center">
            <CircularTimerRing
              progress={progressPct}
              size={256}
              strokeWidth={7}
              variant={isBreak ? "break" : "focus"}
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#5E5E69] mb-1">
                {pomodoro.phase === "work" ? "Focus" : "Break"}
              </span>
              <div className="font-mono tabular-nums leading-none tracking-tight text-5xl sm:text-6xl font-bold text-[#F5F5F7] flex items-center justify-center select-none">
                <span>{String(mins).padStart(2, "0")}</span>
                <span className="mx-1.5 text-[#5E5E69]">:</span>
                <span>{String(secs).padStart(2, "0")}</span>
              </div>
              <span className="mt-1.5 font-mono text-[10px] tabular-nums text-[#9E9EA9]">
                {Math.round(progressPct)}%
              </span>
            </CircularTimerRing>

            <div className="mt-5 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={pomodoro.isRunning ? onPomodoroPause : onPomodoroStart}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  pomodoro.isRunning
                    ? "bg-[#1B1B21] border border-white/[0.14] text-[#F5F5F7] hover:bg-[#24242C]"
                    : isBreak
                    ? "bg-[#FACC15] hover:bg-[#F59E0B] text-[#070709]"
                    : "bg-fiery text-white"
                }`}
              >
                {pomodoro.isRunning ? (
                  <>
                    <Pause className="w-4 h-4" /> Pause Room Timer
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" /> Start Synced Timer
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onPomodoroReset()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#141418] border border-white/[0.08] hover:border-white/[0.16] text-xs font-medium text-[#9E9EA9] hover:text-[#F5F5F7]"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
          </div>

          {showConfig && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onPomodoroConfigure({
                  workMinutes: workMin,
                  shortBreakMinutes: shortMin,
                  longBreakMinutes: longMin,
                });
                setShowConfig(false);
              }}
              className="w-full max-w-md p-4 rounded-xl bg-[#141418] border border-white/[0.08] space-y-3"
            >
              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div>
                  <label className="block font-mono text-[10px] text-[#5E5E69] mb-1">
                    WORK (MIN)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={workMin}
                    onChange={(e) => setWorkMin(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0E0E11] border border-white/[0.08] font-mono text-[#F5F5F7] text-center"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#5E5E69] mb-1">
                    SHORT (MIN)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={shortMin}
                    onChange={(e) => setShortMin(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0E0E11] border border-white/[0.08] font-mono text-[#F5F5F7] text-center"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#5E5E69] mb-1">
                    LONG (MIN)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={longMin}
                    onChange={(e) => setLongMin(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0E0E11] border border-white/[0.08] font-mono text-[#F5F5F7] text-center"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-fiery text-xs font-semibold text-white"
              >
                Apply & Sync Durations
              </button>
            </form>
          )}

          {isBreak && (
            <div className="w-full max-w-md p-3.5 rounded-xl bg-[#141418] border border-[#FACC15]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-[#F5F5F7]">
                Break time! Challenge someone to Table Tennis or Badminton.
              </p>
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onLaunchGame("table-tennis")}
                  className="px-3 py-1.5 rounded-lg bg-[#FACC15] hover:bg-[#F59E0B] text-[#070709] text-xs font-semibold"
                >
                  Table Tennis
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchGame("badminton")}
                  className="px-3 py-1.5 rounded-lg bg-[#1B1B21] border border-white/[0.1] text-[#F5F5F7] text-xs font-semibold"
                >
                  Badminton
                </button>
              </div>
            </div>
          )}

          {/* Shared Study Goals */}
          <div className="w-full max-w-md pt-4 border-t border-white/[0.06] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5E5E69]">
                Shared Study Goals
              </span>
              <span className="font-mono text-[10px] text-[#9E9EA9]">
                {goals.filter((g) => g.completed).length}/{goals.length} DONE
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const t = goalInput.trim();
                if (!t) return;
                onAddGoal(t);
                setGoalInput("");
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder="Add a shared room goal..."
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#141418] border border-white/[0.08] text-xs text-[#F5F5F7] placeholder-[#5E5E69] focus:outline-none focus:border-[#EF233C]/50"
              />
              <button
                type="submit"
                disabled={!goalInput.trim()}
                className="p-2 rounded-xl bg-[#1B1B21] hover:bg-[#24242C] border border-white/[0.1] text-[#F5F5F7] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                aria-label="Add goal"
              >
                <Plus className="w-4 h-4" />
              </button>
            </form>

            <div className="space-y-1 max-h-36 overflow-y-auto">
              {goals.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.06]"
                >
                  <button
                    type="button"
                    onClick={() => onToggleGoal(g.id)}
                    className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                  >
                    {g.completed ? (
                      <CheckSquare className="w-4 h-4 text-[#EF233C] shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-[#5E5E69] shrink-0" />
                    )}
                    <span
                      className={`text-xs truncate ${
                        g.completed ? "line-through text-[#5E5E69]" : "text-[#F5F5F7]"
                      }`}
                    >
                      {g.text}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteGoal(g.id)}
                    className="text-[#5E5E69] hover:text-[#EF233C] transition-colors"
                    aria-label="Delete goal"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Generic Timer / Stopwatch Central Cast
  const genTotalSec = Math.max(0, Math.floor(genMs / 1000));
  const genH = Math.floor(genTotalSec / 3600);
  const genM = Math.floor((genTotalSec % 3600) / 60);
  const genS = genTotalSec % 60;

  const progressPct =
    genericTimer.mode === "countdown" && genericTimer.durationMs > 0
      ? Math.min(
          100,
          Math.max(
            0,
            ((genericTimer.durationMs - genMs) / genericTimer.durationMs) * 100
          )
        )
      : ((genMs % 60000) / 60000) * 100;

  return (
    <div className="w-full h-full rounded-xl bg-[#0E0E11] border border-white/[0.08] shadow-surface-inset flex flex-col overflow-hidden">
      <div className="px-5 py-3 border-b border-white/[0.06] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`w-2 h-2 rounded-full bg-[#EF233C] ${
              genericTimer.isRunning ? "animate-ping" : ""
            }`}
          />
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#F5F5F7]">
            SYNCED {genericTimer.mode === "countdown" ? "COUNTDOWN" : "STOPWATCH"}
          </span>
        </div>
        <button
          type="button"
          onClick={onExitStage}
          className="p-1.5 rounded-lg text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21]"
          aria-label="Close Timer Stage"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-6 flex flex-col items-center justify-center gap-6">
        <div className="inline-flex p-1 rounded-xl bg-[#141418] border border-white/[0.08]">
          <AnimatedBackground
            defaultValue={genericTimer.mode}
            onValueChange={(val) => {
              if (val === "countdown") {
                onGenericConfigure("countdown", genericTimer.durationMs);
              } else if (val === "stopwatch") {
                onGenericConfigure("stopwatch");
              }
            }}
            className="bg-fiery"
          >
            <button
              type="button"
              data-id="countdown"
              className="px-4 py-1.5 text-xs font-medium text-[#9E9EA9] data-[checked=true]:text-white"
            >
              Countdown
            </button>
            <button
              type="button"
              data-id="stopwatch"
              className="px-4 py-1.5 text-xs font-medium text-[#9E9EA9] data-[checked=true]:text-white"
            >
              Stopwatch
            </button>
          </AnimatedBackground>
        </div>

        <div className="flex flex-col items-center">
          <CircularTimerRing
            progress={progressPct}
            size={272}
            strokeWidth={7}
            variant="focus"
          >
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#5E5E69] mb-1.5">
              {genericTimer.mode === "countdown" ? "Remaining" : "Elapsed"}
            </span>
            <div className="font-mono tabular-nums leading-none tracking-tight text-3xl sm:text-4xl font-bold text-[#F5F5F7] flex items-center justify-center select-none">
              <span>{String(genH).padStart(2, "0")}</span>
              <span className="mx-1 text-[#5E5E69]">:</span>
              <span>{String(genM).padStart(2, "0")}</span>
              <span className="mx-1 text-[#5E5E69]">:</span>
              <span>{String(genS).padStart(2, "0")}</span>
            </div>
            {genericTimer.mode === "countdown" && (
              <span className="mt-1.5 font-mono text-[10px] tabular-nums text-[#9E9EA9]">
                {Math.round(progressPct)}%
              </span>
            )}
          </CircularTimerRing>

          <div className="mt-5 flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={genericTimer.isRunning ? onGenericPause : onGenericStart}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                genericTimer.isRunning
                  ? "bg-[#1B1B21] border border-white/[0.14] text-[#F5F5F7]"
                  : "bg-fiery text-white"
              }`}
            >
              {genericTimer.isRunning ? (
                <>
                  <Pause className="w-4 h-4" /> Pause
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" /> Start
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onGenericReset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#141418] border border-white/[0.08] hover:border-white/[0.16] text-xs font-medium text-[#9E9EA9] hover:text-[#F5F5F7]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>

        {genericTimer.mode === "countdown" && (
          <div className="w-full max-w-md space-y-3 pt-4 border-t border-white/[0.06]">
            <div className="grid grid-cols-4 gap-2">
              {[5, 10, 30, 60].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => onGenericConfigure("countdown", mins * 60 * 1000)}
                  className="py-2 rounded-xl bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.08] font-mono text-xs text-[#F5F5F7] transition-colors"
                >
                  {mins}m
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const totalMs = (customH * 3600 + customM * 60 + customS) * 1000;
                if (totalMs > 0) {
                  onGenericConfigure("countdown", totalMs);
                }
              }}
              className="flex items-center gap-2 text-xs"
            >
              <input
                type="number"
                min={0}
                max={23}
                value={customH}
                onChange={(e) => setCustomH(Number(e.target.value))}
                className="w-16 px-2 py-2 rounded-xl bg-[#141418] border border-white/[0.08] font-mono text-center text-[#F5F5F7]"
                aria-label="Hours"
              />
              <span className="font-mono text-[#5E5E69]">:</span>
              <input
                type="number"
                min={0}
                max={59}
                value={customM}
                onChange={(e) => setCustomM(Number(e.target.value))}
                className="w-16 px-2 py-2 rounded-xl bg-[#141418] border border-white/[0.08] font-mono text-center text-[#F5F5F7]"
                aria-label="Minutes"
              />
              <span className="font-mono text-[#5E5E69]">:</span>
              <input
                type="number"
                min={0}
                max={59}
                value={customS}
                onChange={(e) => setCustomS(Number(e.target.value))}
                className="w-16 px-2 py-2 rounded-xl bg-[#141418] border border-white/[0.08] font-mono text-center text-[#F5F5F7]"
                aria-label="Seconds"
              />
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl bg-[#1B1B21] hover:bg-[#24242C] border border-white/[0.1] text-xs font-semibold text-[#F5F5F7]"
              >
                Cast Custom
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
