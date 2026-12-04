"use client";

import React, { useEffect, useState } from "react";
import type { GenericTimerState } from "@/types/socket";
import { Pause, Play, RotateCcw, X } from "lucide-react";

interface GenericTimerProps {
  timer: GenericTimerState;
  onConfigure: (mode: "countdown" | "stopwatch", durationMs?: number) => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onClose: () => void;
}

function formatHMS(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function GenericTimer({
  timer,
  onConfigure,
  onStart,
  onPause,
  onReset,
  onClose,
}: GenericTimerProps) {
  const [displayMs, setDisplayMs] = useState(
    timer.mode === "countdown" ? timer.remainingMs : timer.elapsedMs
  );
  const [customH, setCustomH] = useState(0);
  const [customM, setCustomM] = useState(15);
  const [customS, setCustomS] = useState(0);

  useEffect(() => {
    const sync = () => {
      if (timer.mode === "countdown") {
        if (timer.isRunning && timer.endTimestamp !== null) {
          setDisplayMs(Math.max(0, timer.endTimestamp - Date.now()));
        } else {
          setDisplayMs(timer.remainingMs);
        }
      } else {
        if (timer.isRunning && timer.startTimestamp !== null) {
          setDisplayMs(Math.max(0, Date.now() - timer.startTimestamp));
        } else {
          setDisplayMs(timer.elapsedMs);
        }
      }
    };
    sync();
    if (!timer.isRunning) return;
    const id = setInterval(sync, 200);
    return () => clearInterval(id);
  }, [timer]);

  const applyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const totalMs = (customH * 3600 + customM * 60 + customS) * 1000;
    if (totalMs > 0) {
      onConfigure("countdown", totalMs);
    }
  };

  return (
    <div className="fixed top-16 left-4 sm:left-auto sm:right-4 z-40 w-[330px] studio-glass rounded-2xl p-5 shadow-2xl space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-[#F5F5F7]">Synced Study Timer</h3>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21]"
          aria-label="Close timer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0E0E11] border border-white/[0.08]">
        <button
          onClick={() => onConfigure("countdown", timer.durationMs)}
          className={`py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            timer.mode === "countdown"
              ? "bg-fiery text-white"
              : "text-[#9E9EA9] hover:text-[#F5F5F7]"
          }`}
        >
          Countdown
        </button>
        <button
          onClick={() => onConfigure("stopwatch")}
          className={`py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            timer.mode === "stopwatch"
              ? "bg-fiery text-white"
              : "text-[#9E9EA9] hover:text-[#F5F5F7]"
          }`}
        >
          Stopwatch
        </button>
      </div>

      <div className="text-center py-3 rounded-xl bg-[#0E0E11] border border-white/[0.08]">
        <div className="font-mono tabular-nums text-3xl font-extrabold text-white tracking-wider">
          {formatHMS(displayMs)}
        </div>
        <div className="mt-3 flex items-center justify-center gap-2">
          <button
            onClick={timer.isRunning ? onPause : onStart}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold ${
              timer.isRunning
                ? "bg-[#1B1B21] border border-white/[0.12] text-[#F5F5F7]"
                : "bg-fiery text-white"
            }`}
          >
            {timer.isRunning ? (
              <>
                <Pause className="w-3.5 h-3.5" /> Pause
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" /> Start
              </>
            )}
          </button>
          <button
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#141418] border border-white/[0.08] text-xs font-semibold text-[#9E9EA9] hover:text-[#F5F5F7]"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      {timer.mode === "countdown" && (
        <div className="space-y-3">
          <div className="grid grid-cols-4 gap-1.5">
            {[5, 10, 30, 60].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => onConfigure("countdown", mins * 60 * 1000)}
                className="py-1.5 rounded-lg bg-[#0E0E11] hover:bg-[#1B1B21] border border-white/[0.08] font-mono text-xs text-[#F5F5F7]"
              >
                {mins}m
              </button>
            ))}
          </div>

          <form onSubmit={applyCustom} className="flex items-center gap-1.5 text-xs">
            <input
              type="number"
              min={0}
              max={23}
              value={customH}
              onChange={(e) => setCustomH(Number(e.target.value))}
              className="w-14 px-2 py-1.5 rounded-lg bg-[#0E0E11] border border-white/[0.08] font-mono text-center text-[#F5F5F7]"
              title="Hours"
            />
            <span className="text-[#5E5E69]">:</span>
            <input
              type="number"
              min={0}
              max={59}
              value={customM}
              onChange={(e) => setCustomM(Number(e.target.value))}
              className="w-14 px-2 py-1.5 rounded-lg bg-[#0E0E11] border border-white/[0.08] font-mono text-center text-[#F5F5F7]"
              title="Minutes"
            />
            <span className="text-[#5E5E69]">:</span>
            <input
              type="number"
              min={0}
              max={59}
              value={customS}
              onChange={(e) => setCustomS(Number(e.target.value))}
              className="w-14 px-2 py-1.5 rounded-lg bg-[#0E0E11] border border-white/[0.08] font-mono text-center text-[#F5F5F7]"
              title="Seconds"
            />
            <button
              type="submit"
              className="flex-1 py-1.5 rounded-lg bg-[#1B1B21] hover:bg-[#24242C] border border-white/[0.08] text-xs font-semibold text-[#F5F5F7]"
            >
              Set
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
