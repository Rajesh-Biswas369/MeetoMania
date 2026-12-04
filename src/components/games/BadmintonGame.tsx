"use client";

import React, { useEffect, useRef } from "react";
import type { BadmintonState } from "@/types/socket";
import { playScoreChime } from "@/lib/audioChime";
import { Play, RotateCcw, X } from "lucide-react";

interface BadmintonGameProps {
  state: BadmintonState;
  selfSocketId: string;
  onClaimSeat: (seat: 1 | 2 | null) => void;
  onStart: () => void;
  onInput: (input: {
    vx?: number;
    targetX?: number;
    aimY?: number;
    jump?: boolean;
    swing?: boolean;
  }) => void;
  onClose: () => void;
}

const LOGICAL_W = 900;
const LOGICAL_H = 500;
const FLOOR_Y = 445;
const NET_X = 450;
const NET_TOP_Y = 305;

export function BadmintonGame({
  state,
  selfSocketId,
  onClaimSeat,
  onStart,
  onInput,
  onClose,
}: BadmintonGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const prevScoreRef = useRef({ s1: state.score1, s2: state.score2 });
  const keysRef = useRef({ left: false, right: false });
  const localXRef = useRef(200);
  const useCursorXRef = useRef(false);
  const lastMoveEmitRef = useRef(0);
  const cursorPosRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 200,
    y: 300,
    active: false,
  });
  const visualShuttleRef = useRef({ x: state.shuttle.x, y: state.shuttle.y });
  const shuttleTrailRef = useRef<{ x: number; y: number }[]>([]);

  const mySeat: 1 | 2 | null =
    state.player1?.socketId === selfSocketId
      ? 1
      : state.player2?.socketId === selfSocketId
      ? 2
      : null;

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

    const emitMove = (jump = false, swing = false) => {
      const vx = (keysRef.current.right ? 6 : 0) - (keysRef.current.left ? 6 : 0);
      onInput({ vx, jump, swing });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat && (e.key === " " || e.key === "w" || e.key === "W" || e.key === "ArrowUp")) {
        return;
      }
      if (e.key === "a" || e.key === "A" || e.key === "ArrowLeft") {
        useCursorXRef.current = false;
        keysRef.current.left = true;
        emitMove();
      } else if (e.key === "d" || e.key === "D" || e.key === "ArrowRight") {
        useCursorXRef.current = false;
        keysRef.current.right = true;
        emitMove();
      } else if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") {
        e.preventDefault();
        emitMove(true, false);
      } else if (e.key === " ") {
        e.preventDefault();
        emitMove(false, true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "a" || e.key === "A" || e.key === "ArrowLeft") {
        keysRef.current.left = false;
        emitMove();
      } else if (e.key === "d" || e.key === "D" || e.key === "ArrowRight") {
        keysRef.current.right = false;
        emitMove();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [mySeat, onInput]);

  useEffect(() => {
    let rafId = 0;

    const drawPlayer = (
      ctx: CanvasRenderingContext2D,
      p: BadmintonState["p1"],
      side: 1 | 2,
      color: string
    ) => {
      const dir = side === 1 ? 1 : -1;

      ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
      ctx.beginPath();
      ctx.ellipse(p.x, FLOOR_Y + 4, 22, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(p.x - 13, p.y - 54, 26, 46, 9);
      ctx.fill();

      ctx.fillStyle = "#F5F5F7";
      ctx.beginPath();
      ctx.arc(p.x, p.y - 68, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(p.x + dir * 14, p.y - 44);
      const baseAngle = side === 1 ? -0.35 : 0.35;
      const swingAngle = p.swinging ? dir * 1.15 : baseAngle;
      ctx.rotate(swingAngle);

      ctx.strokeStyle = "#9E9EA9";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(dir * 20, -28);
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(dir * 26, -36, 9, 13, dir * 0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };

    const drawShuttle = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      vx: number,
      vy: number
    ) => {
      ctx.save();
      ctx.translate(x, y);
      const angle = Math.hypot(vx, vy) > 0.5 ? Math.atan2(vy, vx) : -Math.PI / 4;
      ctx.rotate(angle);

      ctx.fillStyle = "#F5F5F7";
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(-14, -8);
      ctx.lineTo(-14, 8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#EF233C";
      ctx.beginPath();
      ctx.arc(5, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const render = () => {
      const s = stateRef.current;
      const vs = visualShuttleRef.current;
      vs.x += (s.shuttle.x - vs.x) * 0.55;
      vs.y += (s.shuttle.y - vs.y) * 0.55;

      if (s.status === "playing" && Math.hypot(s.shuttle.vx, s.shuttle.vy) > 5) {
        shuttleTrailRef.current.push({ x: vs.x, y: vs.y });
        if (shuttleTrailRef.current.length > 8) shuttleTrailRef.current.shift();
      } else if (shuttleTrailRef.current.length > 0) {
        shuttleTrailRef.current.shift();
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (ctx) {
        // Matte charcoal arena
        ctx.fillStyle = "#0B0B0E";
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

        // Court Floor
        ctx.fillStyle = "#141418";
        ctx.fillRect(0, FLOOR_Y, LOGICAL_W, LOGICAL_H - FLOOR_Y);

        // Court boundary line
        ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(28, FLOOR_Y + 2);
        ctx.lineTo(LOGICAL_W - 28, FLOOR_Y + 2);
        ctx.stroke();

        // Net with fiery-red top tape
        ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
        ctx.lineWidth = 1.5;
        for (let y = NET_TOP_Y + 12; y < FLOOR_Y; y += 16) {
          ctx.beginPath();
          ctx.moveTo(NET_X - 4, y);
          ctx.lineTo(NET_X + 4, y);
          ctx.stroke();
        }
        ctx.strokeStyle = "#F5F5F7";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(NET_X, FLOOR_Y);
        ctx.lineTo(NET_X, NET_TOP_Y);
        ctx.stroke();

        ctx.fillStyle = "#EF233C";
        ctx.fillRect(NET_X - 5, NET_TOP_Y - 2, 10, 10);

        // Shuttle trail
        for (let i = 0; i < shuttleTrailRef.current.length; i++) {
          const pt = shuttleTrailRef.current[i];
          const alpha = ((i + 1) / shuttleTrailRef.current.length) * 0.35;
          ctx.fillStyle = `rgba(239, 35, 60, ${alpha})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
          ctx.fill();
        }

        if (Date.now() < s.pointPauseUntil) {
          useCursorXRef.current = false;
        }
        const p1Render =
          mySeat === 1 && useCursorXRef.current
            ? { ...s.p1, x: localXRef.current }
            : s.p1;
        const p2Render =
          mySeat === 2 && useCursorXRef.current
            ? { ...s.p2, x: localXRef.current }
            : s.p2;

        drawPlayer(ctx, p1Render, 1, "#EF233C");
        drawPlayer(ctx, p2Render, 2, "#FACC15");
        drawShuttle(ctx, vs.x, vs.y, s.shuttle.vx, s.shuttle.vy);

        if (mySeat && s.status === "playing" && cursorPosRef.current.active) {
          const { x: cx, y: cy } = cursorPosRef.current;
          ctx.strokeStyle =
            mySeat === 1 ? "rgba(239, 35, 60, 0.55)" : "rgba(250, 204, 21, 0.55)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, 9, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [mySeat]);

  const getCourtClampedX = (rawX: number, seat: 1 | 2) => {
    const minX = seat === 1 ? 45 : NET_X + 38;
    const maxX = seat === 1 ? NET_X - 38 : LOGICAL_W - 45;
    return Math.max(minX, Math.min(maxX, rawX));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * LOGICAL_W;
    const y = ((e.clientY - rect.top) / rect.height) * LOGICAL_H;
    cursorPosRef.current = { x, y, active: true };

    if (!mySeat || state.status !== "playing") return;
    const clampedX = getCourtClampedX(x, mySeat);
    localXRef.current = clampedX;
    useCursorXRef.current = true;

    const now = performance.now();
    if (now - lastMoveEmitRef.current >= 16) {
      lastMoveEmitRef.current = now;
      onInput({ targetX: clampedX });
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!mySeat || state.status !== "playing") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * LOGICAL_W;
    const y = ((e.clientY - rect.top) / rect.height) * LOGICAL_H;
    const clampedX = getCourtClampedX(x, mySeat);
    cursorPosRef.current = { x, y, active: true };
    localXRef.current = clampedX;
    useCursorXRef.current = true;

    if (e.button === 0) {
      onInput({ targetX: clampedX, aimY: y, swing: true });
    } else if (e.button === 2) {
      onInput({ targetX: clampedX, jump: true });
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#0E0E11] rounded-xl overflow-hidden border border-white/[0.08]">
      <div className="px-4 py-2.5 border-b border-white/[0.06] bg-[#141418] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#F5F5F7]">
            Badminton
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
          <span className="font-mono text-[10px] text-[#5E5E69]">/ {state.targetScore}</span>
        </div>

        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21]"
          aria-label="Close Badminton"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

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
              : "Claim Left Court"}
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
              : "Claim Right Court"}
          </button>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] text-[#5E5E69] hidden md:inline">
            Cursor Move · Left-Click Shoot · W / Right-Click Jump
          </span>
          {state.player1 && state.player2 && state.status !== "playing" && (
            <button
              onClick={onStart}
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

      <div className="relative flex-1 min-h-0 flex items-center justify-center p-2 bg-[#070709]">
        <canvas
          ref={canvasRef}
          width={LOGICAL_W}
          height={LOGICAL_H}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          onPointerLeave={() => {
            cursorPosRef.current.active = false;
          }}
          onContextMenu={(e) => e.preventDefault()}
          className="max-w-full max-h-full aspect-[9/5] rounded-xl shadow-2xl border border-white/[0.08] touch-none cursor-crosshair"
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
                onClick={onStart}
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
