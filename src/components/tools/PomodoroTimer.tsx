"use client";

import React, { useEffect, useState } from "react";
import type { PomodoroState } from "@/types/socket";
import { CircularTimerRing } from "@/components/ui/circular-timer-ring";
import { Pause, Play, Square } from "lucide-react";

interface PomodoroTimerProps {
  pomodoro: PomodoroState;
  isStageActive: boolean;
  onCastStage: () => void;
  onStart: () => void;
  onPause: () => void;
  onStop: () => void;
}

export function PomodoroTimer({
  pomodoro,
  isStageActive,
  onCastStage,
  onStart,
  onPause,
  onStop,
}: PomodoroTimerProps) {
  const [displayMs, setDisplayMs] = useState(pomodoro.remainingMs);

  useEffect(() => {
    const syncTime = () => {
      if (pomodoro.isRunning && pomodoro.endTimestamp !== null) {
        setDisplayMs(Math.max(0, pomodoro.endTimestamp - Date.now()));
      } else {
        setDisplayMs(pomodoro.remainingMs);
      }
    };
    syncTime();
    if (!pomodoro.isRunning) return;
    const id = setInterval(syncTime, 250);
    return () => clearInterval(id);
  }, [pomodoro.isRunning, pomodoro.endTimestamp, pomodoro.remainingMs]);

  const totalSec = Math.max(0, Math.ceil(displayMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;

  const isBreak = pomodoro.phase !== "work";
  const totalMs =
    (pomodoro.phase === "work"
      ? pomodoro.workMinutes
      : pomodoro.phase === "shortBreak"
      ? pomodoro.shortBreakMinutes
      : pomodoro.longBreakMinutes) *
    60 *
    1000;
  const pct =
    totalMs > 0 ? Math.min(100, Math.max(0, ((totalMs - displayMs) / totalMs) * 100)) : 0;

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onCastStage}
        className={`inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF233C] ${
          isStageActive
            ? "bg-[#1B1B21] border-[#EF233C]/50 text-[#F5F5F7]"
            : "bg-[#141418] border-white/[0.08] hover:border-white/[0.18] text-[#F5F5F7]"
        }`}
        title="Cast Pomodoro to Central Stage"
      >
        <CircularTimerRing
          progress={pct}
          size={20}
          strokeWidth={3}
          variant={isBreak ? "break" : "focus"}
        />
        <span
          className={`font-mono text-[10px] font-bold uppercase tracking-wider ${
            isBreak ? "text-[#FACC15]" : "text-[#9E9EA9]"
          }`}
        >
          {pomodoro.phase === "work"
            ? "FOCUS"
            : pomodoro.phase === "shortBreak"
            ? "SHORT"
            : "LONG"}
        </span>
        <span className="font-mono tabular-nums leading-none tracking-tight text-sm font-extrabold text-white inline-flex items-center select-none">
          <span>{String(mins).padStart(2, "0")}</span>
          <span className="mx-0.5 text-[#9E9EA9]">:</span>
          <span>{String(secs).padStart(2, "0")}</span>
        </span>
        <span className="font-mono text-[10px] text-[#5E5E69]">
          #{pomodoro.completedCycles}
        </span>
      </button>

      <button
        type="button"
        onClick={pomodoro.isRunning ? onPause : onStart}
        className="p-1.5 rounded-lg bg-[#141418] border border-white/[0.08] hover:border-white/[0.18] text-[#F5F5F7] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF233C]"
        title={pomodoro.isRunning ? "Pause Pomodoro" : "Start & Cast Pomodoro"}
        aria-label={pomodoro.isRunning ? "Pause Pomodoro" : "Start Pomodoro"}
      >
        {pomodoro.isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
      </button>

      <button
        type="button"
        onClick={onStop}
        className="p-1.5 rounded-lg bg-[#141418] border border-white/[0.08] hover:border-[#EF233C]/50 text-[#9E9EA9] hover:text-[#EF233C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF233C]"
        title="Stop Pomodoro Cycle"
        aria-label="Stop Pomodoro Cycle"
      >
        <Square className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
