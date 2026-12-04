"use client";

import React, { useEffect, useRef, useState } from "react";
import type { TableTennisState } from "@/types/socket";
import { playScoreChime } from "@/lib/audioChime";
import { Play, RotateCcw, X } from "lucide-react";

interface TableTennisGameProps {
  state: TableTennisState;
  selfSocketId: string;
  onClaimSeat: (seat: 1 | 2 | null) => void;
  onStart: (targetScore: 7 | 11) => void;
  onMovePaddle: (y: number) => void;
  onShoot?: (aimY: number) => void;
  onClose: () => void;
}

const LOGICAL_W = 800;
const LOGICAL_H = 500;

export function TableTennisGame({
  state,
  selfSocketId,
  onClaimSeat,
  onStart,
  onMovePaddle,
  onShoot,
  onClose,
}: TableTennisGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const [targetScore, setTargetScore] = useState<7 | 11>(7);
  const prevScoreRef = useRef({ s1: state.score1, s2: state.score2 });

  const mySeat: 1 | 2 | null =
    state.player1?.socketId === selfSocketId
      ? 1
      : state.player2?.socketId === selfSocketId
      ? 2
      : null;

  const localYRef = useRef(250);
  const localSwingUntilRef = useRef(0);
  const lastMoveEmitRef = useRef(0);
  const cursorAimRef = useRef<{ x: number; y: number; active: boolean }>({
    x: LOGICAL_W / 2,
    y: LOGICAL_H / 2,
    active: false,
  });
  const visualRef = useRef({
    ballX: state.ballX,
    ballY: state.ballY,
    p1Y: state.p1Y,
    p2Y: state.p2Y,
  });
  const trailRef = useRef<{ x: number; y: number }[]>([]);
  const keysRef = useRef<{ up: boolean; down: boolean }>({ up: false, down: false });

  useEffect(() => {
    if (
      state.score1 !== prevScoreRef.current.s1 ||
      state.score2 !== prevScoreRef.current.s2
    ) {
      if (state.score1 > 0 || state.score2 > 0) {
        playScoreChime();
      }
      prevScoreRef.current = { s1: state.score1, s2: state.score2 };
    }
  }, [state.score1, state.score2]);

  useEffect(() => {
    if (!mySeat) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") {
        keysRef.current.up = true;
      } else if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") {
        keysRef.current.down = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") {
        keysRef.current.up = false;
      } else if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") {
        keysRef.current.down = false;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [mySeat]);

  useEffect(() => {
    let rafId = 0;

    const render = () => {
      const s = stateRef.current;
      const v = visualRef.current;

      if (mySeat && s.status === "playing") {
        let moved = false;
        if (keysRef.current.up) {
          localYRef.current = Math.max(56, localYRef.current - 7.5);
          moved = true;
        }
        if (keysRef.current.down) {
          localYRef.current = Math.min(LOGICAL_H - 56, localYRef.current + 7.5);
          moved = true;
        }
        if (moved) {
          onMovePaddle(localYRef.current);
        }
      }

      v.ballX += (s.ballX - v.ballX) * 0.45;
      v.ballY += (s.ballY - v.ballY) * 0.45;
      v.p1Y += ((mySeat === 1 ? localYRef.current : s.p1Y) - v.p1Y) * 0.5;
      v.p2Y += ((mySeat === 2 ? localYRef.current : s.p2Y) - v.p2Y) * 0.5;

      const speed = Math.hypot(s.ballVX, s.ballVY);
      if (s.status === "playing" && speed > 6.5) {
        trailRef.current.push({ x: v.ballX, y: v.ballY });
        if (trailRef.current.length > 9) trailRef.current.shift();
      } else if (trailRef.current.length > 0) {
        trailRef.current.shift();
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (ctx) {
        // Matte charcoal table
        ctx.fillStyle = "#111115";
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

        // Crisp hairline border
        ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
        ctx.lineWidth = 2;
        ctx.strokeRect(12, 12, LOGICAL_W - 24, LOGICAL_H - 24);

        // Horizontal center line
        ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(12, LOGICAL_H / 2);
        ctx.lineTo(LOGICAL_W - 12, LOGICAL_H / 2);
        ctx.stroke();

        // Crisp white center net line
        ctx.setLineDash([8, 8]);
        ctx.strokeStyle = "rgba(245, 245, 247, 0.65)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(LOGICAL_W / 2, 12);
        ctx.lineTo(LOGICAL_W / 2, LOGICAL_H - 12);
        ctx.stroke();
        ctx.setLineDash([]);

        // Ember rally trail
        for (let i = 0; i < trailRef.current.length; i++) {
          const pt = trailRef.current[i];
          const alpha = ((i + 1) / trailRef.current.length) * 0.35;
          ctx.fillStyle = `rgba(250, 204, 21, ${alpha})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 4 + (i / trailRef.current.length) * 3.5, 0, Math.PI * 2);
          ctx.fill();
        }

        const now = Date.now();
        const p1Swing =
          (s.p1SwingUntil ?? 0) >= now ||
          (mySeat === 1 && localSwingUntilRef.current >= now);
        const p2Swing =
          (s.p2SwingUntil ?? 0) >= now ||
          (mySeat === 2 && localSwingUntilRef.current >= now);

        // Player 1 Paddle (Fiery Red)
        ctx.shadowColor = p1Swing ? "#FF4518" : "rgba(239, 35, 60, 0.45)";
        ctx.shadowBlur = p1Swing ? 22 : 14;
        ctx.fillStyle = p1Swing ? "#FF4518" : "#EF233C";
        ctx.beginPath();
        ctx.roundRect(22 + (p1Swing ? 7 : 0), v.p1Y - 44, 12, 88, 6);
        ctx.fill();

        // Player 2 Paddle (Vibrant Gold)
        ctx.shadowColor = p2Swing ? "#FEF08A" : "rgba(250, 204, 21, 0.4)";
        ctx.shadowBlur = p2Swing ? 22 : 14;
        ctx.fillStyle = p2Swing ? "#FEF08A" : "#FACC15";
        ctx.beginPath();
        ctx.roundRect(LOGICAL_W - 34 - (p2Swing ? 7 : 0), v.p2Y - 44, 12, 88, 6);
        ctx.fill();

        // Subtle cursor aim reticle for active player
        if (mySeat && s.status === "playing" && cursorAimRef.current.active) {
          const cx = cursorAimRef.current.x;
          const cy = cursorAimRef.current.y;
          ctx.shadowBlur = 0;
          ctx.strokeStyle =
            mySeat === 1 ? "rgba(239, 35, 60, 0.55)" : "rgba(250, 204, 21, 0.55)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, 9, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Ball
        ctx.shadowColor = speed > 8 ? "#FF4518" : "rgba(255, 255, 255, 0.4)";
        ctx.shadowBlur = speed > 8 ? 16 : 8;
        ctx.fillStyle = speed > 8 ? "#FF4518" : "#F5F5F7";
        ctx.beginPath();
        ctx.arc(v.ballX, v.ballY, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [mySeat, onMovePaddle]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * LOGICAL_W;
    const y = ((e.clientY - rect.top) / rect.height) * LOGICAL_H;
    cursorAimRef.current = { x, y, active: true };

    if (!mySeat || state.status !== "playing") return;
    const clamped = Math.max(56, Math.min(LOGICAL_H - 56, y));
    localYRef.current = clamped;

    const now = performance.now();
    if (now - lastMoveEmitRef.current >= 14) {
      lastMoveEmitRef.current = now;
      onMovePaddle(clamped);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 || !mySeat || state.status !== "playing") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * LOGICAL_W;
    const y = ((e.clientY - rect.top) / rect.height) * LOGICAL_H;
    const clamped = Math.max(56, Math.min(LOGICAL_H - 56, y));
    cursorAimRef.current = { x, y: clamped, active: true };
    localYRef.current = clamped;
    onMovePaddle(clamped);
    localSwingUntilRef.current = Date.now() + 180;
    onShoot?.(clamped);
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#0E0E11] rounded-xl overflow-hidden border border-white/[0.08]">
      {/* Header / Scoreboard */}
      <div className="px-4 py-2.5 border-b border-white/[0.06] bg-[#141418] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] font-mono text-[#F5F5F7]">
            Table Tennis
          </span>
          {!mySeat && (
            <span className="px-2 py-0.5 rounded bg-[#0E0E11] border border-white/[0.08] font-mono text-[10px] uppercase tracking-wider text-[#9E9EA9]">
              Spectator
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 px-4 py-1 rounded-xl bg-[#0E0E11] border border-white/[0.08]">
          <span className="text-xs font-medium text-[#EF233C] truncate max-w-[100px]">
            {state.player1?.name || "Seat 1"}
          </span>
          <span className="font-mono tabular-nums text-base font-bold text-[#F5F5F7]">
            {state.score1} : {state.score2}
          </span>
          <span className="text-xs font-medium text-[#FACC15] truncate max-w-[100px]">
            {state.player2?.name || "Seat 2"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={targetScore}
            onChange={(e) => setTargetScore(Number(e.target.value) as 7 | 11)}
            disabled={state.status === "playing"}
            className="px-2 py-1 rounded-lg bg-[#0E0E11] border border-white/[0.08] font-mono text-xs text-[#9E9EA9]"
          >
            <option value={7}>First to 7</option>
            <option value={11}>First to 11</option>
          </select>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21]"
            aria-label="Close Table Tennis"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Seat Bar */}
      <div className="px-4 py-2 border-b border-white/[0.06] bg-[#0E0E11] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <button
            onClick={() => onClaimSeat(mySeat === 1 ? null : 1)}
            disabled={Boolean(state.player1 && state.player1.socketId !== selfSocketId)}
            className={`px-3 py-1 rounded-lg font-medium border transition-colors ${
              mySeat === 1
                ? "bg-[#EF233C] border-[#EF233C] text-white"
                : state.player1
                ? "bg-[#141418] border-white/[0.06] text-[#5E5E69] cursor-not-allowed"
                : "bg-[#141418] border-white/[0.1] text-[#F5F5F7] hover:border-[#EF233C]/50"
            }`}
          >
            {mySeat === 1
              ? "Leave P1"
              : state.player1
              ? `P1: ${state.player1.name}`
              : "Claim Player 1"}
          </button>

          <button
            onClick={() => onClaimSeat(mySeat === 2 ? null : 2)}
            disabled={Boolean(state.player2 && state.player2.socketId !== selfSocketId)}
            className={`px-3 py-1 rounded-lg font-medium border transition-colors ${
              mySeat === 2
                ? "bg-[#FACC15] border-[#FACC15] text-[#070709]"
                : state.player2
                ? "bg-[#141418] border-white/[0.06] text-[#5E5E69] cursor-not-allowed"
                : "bg-[#141418] border-white/[0.1] text-[#F5F5F7] hover:border-[#FACC15]/50"
            }`}
          >
            {mySeat === 2
              ? "Leave P2"
              : state.player2
              ? `P2: ${state.player2.name}`
              : "Claim Player 2"}
          </button>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] text-[#5E5E69] hidden md:inline">
            Cursor Move · Left-Click Shoot · W/S
          </span>
          {state.player1 && state.player2 && state.status !== "playing" && (
            <button
              onClick={() => onStart(targetScore)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-lg bg-fiery text-white font-semibold transition-all"
            >
              {state.status === "finished" ? (
                <>
                  <RotateCcw className="w-3.5 h-3.5" /> Rematch
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" /> Start Match
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Canvas Stage */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center p-2 bg-[#070709]">
        <canvas
          ref={canvasRef}
          width={LOGICAL_W}
          height={LOGICAL_H}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          onPointerLeave={() => {
            cursorAimRef.current.active = false;
          }}
          className="max-w-full max-h-full aspect-[8/5] rounded-xl shadow-2xl border border-white/[0.08] touch-none cursor-crosshair"
        />

        {state.status === "finished" && state.winner && (
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="studio-surface rounded-2xl p-6 text-center space-y-3 border border-[#EF233C]/40 max-w-xs w-full">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#EF233C]">
                Match Complete
              </span>
              <h4 className="text-lg font-bold text-[#F5F5F7]">
                {state.winner === 1 ? state.player1?.name : state.player2?.name} Wins
              </h4>
              <p className="text-sm font-mono tabular-nums text-[#9E9EA9]">
                {state.score1} – {state.score2}
              </p>
              <button
                onClick={() => onStart(targetScore)}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-fiery text-white text-xs font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Instant Rematch
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
