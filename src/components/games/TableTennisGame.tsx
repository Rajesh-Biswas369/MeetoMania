"use client";

import React, { useEffect, useRef, useState } from "react";
import type { TableTennisState } from "@/types/socket";
import { playScoreChime } from "@/lib/audioChime";
import { Bot, Play, RotateCcw, Users, X } from "lucide-react";

interface TableTennisGameProps {
  state: TableTennisState;
  selfSocketId: string;
  onClaimSeat: (seat: 1 | 2 | null) => void;
  onStart: (targetScore: 7 | 11) => void;
  onMovePaddle: (y: number) => void;
  onShoot?: (aimY: number, power?: "smash" | "lob") => void;
  onClose: () => void;
}

const LOGICAL_W = 800;
const LOGICAL_H = 500;
const PADDLE_H = 88;
const PADDLE_MARGIN = 28;
const BALL_R = 8;

interface SoloTTState {
  status: "idle" | "playing" | "finished";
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
  targetScore: 7 | 11;
  winner: 1 | 2 | null;
  servePauseUntil: number;
  p1SwingUntil: number;
  p1LobUntil: number;
  p2SwingUntil: number;
}

function createFreshSoloTT(targetScore: 7 | 11): SoloTTState {
  return {
    status: "playing",
    p1Y: LOGICAL_H / 2,
    p2Y: LOGICAL_H / 2,
    p1VY: 0,
    p2VY: 0,
    ballX: LOGICAL_W / 2,
    ballY: LOGICAL_H / 2,
    ballVX: -5.8,
    ballVY: (Math.random() - 0.5) * 3.4,
    ballSpin: 0,
    score1: 0,
    score2: 0,
    targetScore,
    winner: null,
    servePauseUntil: Date.now() + 350,
    p1SwingUntil: 0,
    p1LobUntil: 0,
    p2SwingUntil: 0,
  };
}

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
  const [playMode, setPlayMode] = useState<"solo" | "online">(() =>
    state.player1 && state.player2 ? "online" : "solo"
  );
  const playModeRef = useRef(playMode);
  playModeRef.current = playMode;

  const [soloUi, setSoloUi] = useState<{
    status: "idle" | "playing" | "finished";
    score1: number;
    score2: number;
    winner: 1 | 2 | null;
  }>({
    status: "idle",
    score1: 0,
    score2: 0,
    winner: null,
  });

  const [activeInputs, setActiveInputs] = useState({
    cursor: false,
    lmb: false,
    rmb: false,
    keys: false,
  });
  const inputFlashTimeouts = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const flashInput = (key: "cursor" | "lmb" | "rmb" | "keys") => {
    setActiveInputs((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
    if (inputFlashTimeouts.current[key]) {
      clearTimeout(inputFlashTimeouts.current[key]);
    }
    inputFlashTimeouts.current[key] = setTimeout(() => {
      setActiveInputs((prev) => ({ ...prev, [key]: false }));
    }, 180);
  };

  const soloRef = useRef<SoloTTState>(createFreshSoloTT(7));
  useEffect(() => {
    soloRef.current.status = "idle";
  }, []);

  const prevScoreRef = useRef({ s1: state.score1, s2: state.score2 });
  const autoClaimedRef = useRef(false);

  const mySeat: 1 | 2 | null =
    state.player1?.socketId === selfSocketId
      ? 1
      : state.player2?.socketId === selfSocketId
      ? 2
      : null;

  // Switch automatically to online if two humans start playing online
  useEffect(() => {
    if (state.status === "playing" && state.player1 && state.player2) {
      setPlayMode("online");
    }
  }, [state.status, state.player1, state.player2]);

  // Auto-claim open seat when entering 2P Online so player isn't stuck as Spectator
  useEffect(() => {
    if (playMode !== "online" || mySeat !== null || autoClaimedRef.current) return;
    if (!state.player1) {
      autoClaimedRef.current = true;
      onClaimSeat(1);
    } else if (!state.player2) {
      autoClaimedRef.current = true;
      onClaimSeat(2);
    }
  }, [playMode, mySeat, state.player1, state.player2, onClaimSeat]);

  const localYRef = useRef(250);
  const localSwingUntilRef = useRef(0);
  const localLobUntilRef = useRef(0);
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
    if (playMode === "online") {
      if (
        state.score1 !== prevScoreRef.current.s1 ||
        state.score2 !== prevScoreRef.current.s2
      ) {
        if (state.score1 > 0 || state.score2 > 0) {
          playScoreChime();
        }
        prevScoreRef.current = { s1: state.score1, s2: state.score2 };
      }
    }
  }, [state.score1, state.score2, playMode]);

  const getCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const startSoloMatch = (scoreTarget: 7 | 11 = targetScore) => {
    const fresh = createFreshSoloTT(scoreTarget);
    fresh.p1Y = localYRef.current;
    soloRef.current = fresh;
    visualRef.current = {
      ballX: fresh.ballX,
      ballY: fresh.ballY,
      p1Y: fresh.p1Y,
      p2Y: fresh.p2Y,
    };
    trailRef.current = [];
    setSoloUi({ status: "playing", score1: 0, score2: 0, winner: null });
  };

  const triggerPrimaryAction = (aimY: number) => {
    flashInput("lmb");
    if (playModeRef.current === "solo") {
      const tt = soloRef.current;
      if (tt.status !== "playing") {
        startSoloMatch(targetScore);
        return;
      }
      const now = Date.now();
      tt.p1SwingUntil = now + 200;
      localSwingUntilRef.current = now + 200;
      if (now < tt.servePauseUntil) tt.servePauseUntil = now;

      const paddleX = PADDLE_MARGIN;
      const inH = tt.ballX >= paddleX - 18 && tt.ballX <= paddleX + 105;
      const inV = Math.abs(tt.ballY - tt.p1Y) <= PADDLE_H / 2 + 38;
      if (inH && inV) {
        const clampedAimY = Math.max(24, Math.min(LOGICAL_H - 24, aimY));
        const dx = LOGICAL_W - PADDLE_MARGIN - tt.ballX;
        const dy = clampedAimY - tt.ballY;
        const dist = Math.hypot(dx, dy) || 1;
        const speed = 14.5;
        tt.ballVX = (dx / dist) * speed;
        tt.ballVY = (dy / dist) * speed;
        tt.ballSpin = Math.max(-1.2, Math.min(1.2, (clampedAimY - tt.p1Y) * 0.012));
        tt.ballX = Math.max(tt.ballX, paddleX + 14 + BALL_R);
      }
      return;
    }

    if (!mySeat || stateRef.current.status !== "playing") return;
    localSwingUntilRef.current = Date.now() + 190;
    onShoot?.(aimY, "smash");
  };

  const triggerSecondaryAction = (aimY: number) => {
    flashInput("rmb");
    if (playModeRef.current === "solo") {
      const tt = soloRef.current;
      if (tt.status !== "playing") {
        startSoloMatch(targetScore);
        return;
      }
      const now = Date.now();
      tt.p1LobUntil = now + 280;
      localLobUntilRef.current = now + 280;
      if (now < tt.servePauseUntil) tt.servePauseUntil = now;

      const paddleX = PADDLE_MARGIN;
      const inH = tt.ballX >= paddleX - 18 && tt.ballX <= paddleX + 120;
      const inV = Math.abs(tt.ballY - tt.p1Y) <= PADDLE_H / 2 + 52;
      if (inH && inV) {
        const clampedAimY = Math.max(28, Math.min(LOGICAL_H - 28, aimY));
        const dx = LOGICAL_W - PADDLE_MARGIN - tt.ballX;
        const dy = clampedAimY - tt.ballY;
        const dist = Math.hypot(dx, dy) || 1;
        const speed = 8.4;
        tt.ballVX = (dx / dist) * speed;
        tt.ballVY = (dy / dist) * speed - 2.0;
        tt.ballSpin = -0.95;
        tt.ballX = Math.max(tt.ballX, paddleX + 14 + BALL_R);
      }
      return;
    }

    if (!mySeat || stateRef.current.status !== "playing") return;
    localLobUntilRef.current = Date.now() + 260;
    onShoot?.(aimY, "lob");
  };

  // Keyboard support (WASD, Arrows, Space=Smash, Shift=Lob/Block)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") {
        e.preventDefault();
        keysRef.current.up = true;
        flashInput("keys");
      } else if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") {
        e.preventDefault();
        keysRef.current.down = true;
        flashInput("keys");
      } else if (e.key === " ") {
        e.preventDefault();
        triggerPrimaryAction(cursorAimRef.current.y || localYRef.current);
      } else if (e.key === "Shift") {
        e.preventDefault();
        triggerSecondaryAction(cursorAimRef.current.y || localYRef.current);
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
  }, [mySeat, targetScore]); // eslint-disable-line react-hooks/exhaustive-deps

  // Main 60fps Game & Canvas Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const stepSoloPhysics = (dtScale: number) => {
      const tt = soloRef.current;
      tt.p1Y = localYRef.current;
      if (tt.status !== "playing") return;

      const now = Date.now();
      if (now < tt.servePauseUntil) return;

      // Smart AI Bot tracking P2 paddle smoothly
      const targetBotY =
        tt.ballVX > 0
          ? tt.ballY + tt.ballVY * 4.5
          : LOGICAL_H / 2 + Math.sin(now * 0.002) * 36;
      const clampedBotTarget = Math.max(56, Math.min(LOGICAL_H - 56, targetBotY));
      const diff = clampedBotTarget - tt.p2Y;
      const botMaxStep = 5.4 * dtScale;
      const stepY = Math.sign(diff) * Math.min(Math.abs(diff), botMaxStep);
      tt.p2VY = stepY;
      tt.p2Y += stepY;

      tt.ballVY += tt.ballSpin * 0.04 * dtScale;
      tt.ballX += tt.ballVX * dtScale;
      tt.ballY += tt.ballVY * dtScale;

      if (tt.ballY - BALL_R <= 12) {
        tt.ballY = 12 + BALL_R;
        tt.ballVY = Math.abs(tt.ballVY);
      } else if (tt.ballY + BALL_R >= LOGICAL_H - 12) {
        tt.ballY = LOGICAL_H - 12 - BALL_R;
        tt.ballVY = -Math.abs(tt.ballVY);
      }

      // P1 paddle collision
      const p1X = PADDLE_MARGIN;
      const lobWindow = tt.p1LobUntil >= now;
      const smashWindow = tt.p1SwingUntil >= now;
      const reachPad = lobWindow ? 24 : 10;
      if (
        tt.ballVX < 0 &&
        tt.ballX - BALL_R <= p1X + 14 &&
        tt.ballX - BALL_R >= p1X - 12 &&
        tt.ballY >= tt.p1Y - PADDLE_H / 2 - reachPad &&
        tt.ballY <= tt.p1Y + PADDLE_H / 2 + reachPad
      ) {
        const offset = Math.max(-1, Math.min(1, (tt.ballY - tt.p1Y) / (PADDLE_H / 2)));
        const baseSpeed = Math.hypot(tt.ballVX, tt.ballVY);
        const speed = smashWindow
          ? Math.min(15.2, baseSpeed * 1.18 + 1.2)
          : lobWindow
          ? 8.5
          : Math.min(13.8, baseSpeed * 1.055 + 0.2);
        const bounceAngle = offset * (Math.PI / 3.2);
        tt.ballVX = Math.abs(speed * Math.cos(bounceAngle));
        tt.ballVY = speed * Math.sin(bounceAngle) + tt.p1VY * 0.16;
        tt.ballSpin = lobWindow ? -0.9 : tt.p1VY * 0.08 + offset * 0.4;
        tt.ballX = p1X + 14 + BALL_R;
      }

      // Smart AI Bot P2 paddle collision
      const p2X = LOGICAL_W - PADDLE_MARGIN;
      if (
        tt.ballVX > 0 &&
        tt.ballX + BALL_R >= p2X - 14 &&
        tt.ballX + BALL_R <= p2X + 12 &&
        tt.ballY >= tt.p2Y - PADDLE_H / 2 - 10 &&
        tt.ballY <= tt.p2Y + PADDLE_H / 2 + 10
      ) {
        tt.p2SwingUntil = now + 150;
        const offset = (tt.ballY - tt.p2Y) / (PADDLE_H / 2);
        const speed = Math.min(13.6, Math.hypot(tt.ballVX, tt.ballVY) * 1.05 + 0.25);
        const bounceAngle = offset * (Math.PI / 3.3);
        tt.ballVX = -Math.abs(speed * Math.cos(bounceAngle));
        tt.ballVY = speed * Math.sin(bounceAngle) + tt.p2VY * 0.14;
        tt.ballSpin = tt.p2VY * 0.06 + offset * 0.3;
        tt.ballX = p2X - 14 - BALL_R;
      }

      tt.p1VY *= 0.75;

      const resetSoloBall = (towards: 1 | 2) => {
        tt.ballX = LOGICAL_W / 2;
        tt.ballY = LOGICAL_H / 2;
        const speed = 5.8;
        const angle = (Math.random() - 0.5) * 0.7;
        tt.ballVX = (towards === 1 ? -1 : 1) * speed * Math.cos(angle);
        tt.ballVY = speed * Math.sin(angle);
        tt.ballSpin = 0;
        tt.servePauseUntil = Date.now() + 450;
      };

      if (tt.ballX < 0) {
        tt.score2 += 1;
        playScoreChime();
        if (tt.score2 >= tt.targetScore) {
          tt.status = "finished";
          tt.winner = 2;
        } else {
          resetSoloBall(1);
        }
        setSoloUi({
          status: tt.status,
          score1: tt.score1,
          score2: tt.score2,
          winner: tt.winner,
        });
      } else if (tt.ballX > LOGICAL_W) {
        tt.score1 += 1;
        playScoreChime();
        if (tt.score1 >= tt.targetScore) {
          tt.status = "finished";
          tt.winner = 1;
        } else {
          resetSoloBall(2);
        }
        setSoloUi({
          status: tt.status,
          score1: tt.score1,
          score2: tt.score2,
          winner: tt.winner,
        });
      }
    };

    const render = (nowTs: number) => {
      const dtScale = Math.min(2, Math.max(0.4, (nowTs - lastTs) / 20));
      lastTs = nowTs;

      const isSolo = playModeRef.current === "solo";
      const s = stateRef.current;
      const solo = soloRef.current;
      const canControl = isSolo ? solo.status === "playing" : Boolean(mySeat && s.status === "playing");

      if (canControl) {
        let moved = false;
        const prevY = localYRef.current;
        if (keysRef.current.up) {
          localYRef.current = Math.max(56, localYRef.current - 7.5 * dtScale);
          moved = true;
        }
        if (keysRef.current.down) {
          localYRef.current = Math.min(LOGICAL_H - 56, localYRef.current + 7.5 * dtScale);
          moved = true;
        }
        if (moved) {
          if (isSolo) {
            solo.p1VY = localYRef.current - prevY;
          } else {
            onMovePaddle(localYRef.current);
          }
        }
      }

      if (isSolo) {
        stepSoloPhysics(dtScale);
      }

      const v = visualRef.current;
      const activeBallVX = isSolo ? solo.ballVX : s.ballVX;
      const activeBallVY = isSolo ? solo.ballVY : s.ballVY;
      const activeStatus = isSolo ? solo.status : s.status;

      if (isSolo) {
        v.ballX = solo.ballX;
        v.ballY = solo.ballY;
        v.p1Y = localYRef.current;
        v.p2Y = solo.p2Y;
      } else {
        v.ballX += (s.ballX - v.ballX) * 0.48;
        v.ballY += (s.ballY - v.ballY) * 0.48;
        v.p1Y += ((mySeat === 1 ? localYRef.current : s.p1Y) - v.p1Y) * 0.55;
        v.p2Y += ((mySeat === 2 ? localYRef.current : s.p2Y) - v.p2Y) * 0.55;
      }

      const speed = Math.hypot(activeBallVX, activeBallVY);
      if (activeStatus === "playing" && speed > 6.5) {
        trailRef.current.push({ x: v.ballX, y: v.ballY });
        if (trailRef.current.length > 9) trailRef.current.shift();
      } else if (trailRef.current.length > 0) {
        trailRef.current.shift();
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#111115";
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

        ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
        ctx.lineWidth = 2;
        ctx.strokeRect(12, 12, LOGICAL_W - 24, LOGICAL_H - 24);

        ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(12, LOGICAL_H / 2);
        ctx.lineTo(LOGICAL_W - 12, LOGICAL_H / 2);
        ctx.stroke();

        ctx.setLineDash([8, 8]);
        ctx.strokeStyle = "rgba(245, 245, 247, 0.65)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(LOGICAL_W / 2, 12);
        ctx.lineTo(LOGICAL_W / 2, LOGICAL_H - 12);
        ctx.stroke();
        ctx.setLineDash([]);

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
          (isSolo ? solo.p1SwingUntil : s.p1SwingUntil ?? 0) >= now ||
          ((isSolo || mySeat === 1) && localSwingUntilRef.current >= now);
        const p1Lob =
          (isSolo && solo.p1LobUntil >= now) ||
          ((isSolo || mySeat === 1) && localLobUntilRef.current >= now);
        const p2Swing = (isSolo ? solo.p2SwingUntil : s.p2SwingUntil ?? 0) >= now;

        // Player 1 Paddle (Fiery Red, or Golden Shield rim on RMB lob/block)
        ctx.shadowColor = p1Lob ? "#FACC15" : p1Swing ? "#FF4518" : "rgba(239, 35, 60, 0.45)";
        ctx.shadowBlur = p1Lob || p1Swing ? 22 : 14;
        ctx.fillStyle = p1Lob ? "#FACC15" : p1Swing ? "#FF4518" : "#EF233C";
        ctx.beginPath();
        ctx.roundRect(22 + (p1Swing ? 8 : 0), v.p1Y - 44, 12, 88, 6);
        ctx.fill();

        // Player 2 Paddle
        ctx.shadowColor = p2Swing ? "#FEF08A" : "rgba(250, 204, 21, 0.4)";
        ctx.shadowBlur = p2Swing ? 22 : 14;
        ctx.fillStyle = p2Swing ? "#FEF08A" : "#FACC15";
        ctx.beginPath();
        ctx.roundRect(LOGICAL_W - 34 - (p2Swing ? 8 : 0), v.p2Y - 44, 12, 88, 6);
        ctx.fill();

        // Ball
        ctx.shadowColor = speed > 8 ? "#FF4518" : "rgba(255, 255, 255, 0.4)";
        ctx.shadowBlur = speed > 8 ? 16 : 8;
        ctx.fillStyle = speed > 8 ? "#FF4518" : "#F5F5F7";
        ctx.beginPath();
        ctx.arc(v.ballX, v.ballY, BALL_R, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Subtle cursor aim reticle
        if ((isSolo || mySeat) && activeStatus === "playing" && cursorAimRef.current.active) {
          const { x: cx, y: cy } = cursorAimRef.current;
          ctx.strokeStyle =
            isSolo || mySeat === 1
              ? "rgba(239, 35, 60, 0.6)"
              : "rgba(250, 204, 21, 0.6)";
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
  }, [mySeat, onMovePaddle]);

  const moveToClientPoint = (clientX: number, clientY: number) => {
    const coords = getCanvasCoords(clientX, clientY);
    if (!coords) return null;
    const clamped = Math.max(56, Math.min(LOGICAL_H - 56, coords.y));
    cursorAimRef.current = { x: coords.x, y: clamped, active: true };
    const prevY = localYRef.current;
    localYRef.current = clamped;
    flashInput("cursor");

    if (playModeRef.current === "solo") {
      soloRef.current.p1VY = clamped - prevY;
      soloRef.current.p1Y = clamped;
      return clamped;
    }

    if (mySeat && stateRef.current.status === "playing") {
      const now = performance.now();
      if (now - lastMoveEmitRef.current >= 14) {
        lastMoveEmitRef.current = now;
        onMovePaddle(clamped);
      }
    }
    return clamped;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    moveToClientPoint(e.clientX, e.clientY);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const aimY = moveToClientPoint(e.clientX, e.clientY) ?? localYRef.current;
    if (playMode === "online" && mySeat && state.status === "playing") {
      onMovePaddle(aimY);
    }

    if (e.button === 0) {
      triggerPrimaryAction(aimY);
    } else if (e.button === 2) {
      triggerSecondaryAction(aimY);
    }
  };

  const isSolo = playMode === "solo";
  const displayStatus = isSolo ? soloUi.status : state.status;
  const displayS1 = isSolo ? soloUi.score1 : state.score1;
  const displayS2 = isSolo ? soloUi.score2 : state.score2;
  const displayWinner = isSolo ? soloUi.winner : state.winner;
  const displayP1Name = isSolo ? "You" : state.player1?.name || "Seat 1";
  const displayP2Name = isSolo ? "Smart AI Bot" : state.player2?.name || "Seat 2";

  return (
    <div className="w-full h-full flex flex-col bg-[#0E0E11] rounded-xl overflow-hidden border border-white/[0.08]">
      {/* Header / Scoreboard */}
      <div className="px-4 py-2.5 border-b border-white/[0.06] bg-[#141418] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] font-mono text-[#F5F5F7]">
            Table Tennis
          </span>
          <div className="inline-flex p-0.5 rounded-lg bg-[#0E0E11] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setPlayMode("solo")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                playMode === "solo"
                  ? "bg-[#EF233C] text-white"
                  : "text-[#9E9EA9] hover:text-[#F5F5F7]"
              }`}
            >
              <Bot className="w-3 h-3" /> Solo vs Bot
            </button>
            <button
              type="button"
              onClick={() => setPlayMode("online")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                playMode === "online"
                  ? "bg-[#FACC15] text-[#070709] font-semibold"
                  : "text-[#9E9EA9] hover:text-[#F5F5F7]"
              }`}
            >
              <Users className="w-3 h-3" /> 2P Online
            </button>
          </div>
          {playMode === "online" && !mySeat && (
            <span className="px-2 py-0.5 rounded bg-[#0E0E11] border border-white/[0.08] font-mono text-[10px] uppercase tracking-wider text-[#9E9EA9]">
              Spectator
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 px-4 py-1 rounded-xl bg-[#0E0E11] border border-white/[0.08]">
          <span className="text-xs font-medium text-[#EF233C] truncate max-w-[100px]">
            {displayP1Name}
          </span>
          <span className="font-mono tabular-nums text-base font-bold text-[#F5F5F7]">
            {displayS1} : {displayS2}
          </span>
          <span className="text-xs font-medium text-[#FACC15] truncate max-w-[100px]">
            {displayP2Name}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={targetScore}
            onChange={(e) => setTargetScore(Number(e.target.value) as 7 | 11)}
            disabled={displayStatus === "playing"}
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

      {/* Seat / Action Bar */}
      <div className="px-4 py-2 border-b border-white/[0.06] bg-[#0E0E11] flex flex-wrap items-center justify-between gap-2 text-xs">
        {isSolo ? (
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-[#EF233C]/15 border border-[#EF233C]/40 text-[#F5F5F7] font-medium">
              P1: You (Cursor + Mouse)
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#FACC15]/10 border border-[#FACC15]/30 text-[#FACC15] font-medium">
              P2: Smart AI Bot
            </span>
          </div>
        ) : (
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
        )}

        <div className="flex items-center gap-2">
          {isSolo ? (
            <button
              type="button"
              onClick={() => startSoloMatch(targetScore)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-lg bg-fiery text-white font-semibold transition-all"
            >
              {displayStatus === "playing" ? (
                <>
                  <RotateCcw className="w-3.5 h-3.5" /> Restart Match
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" /> Start Match
                </>
              )}
            </button>
          ) : state.player1 && state.player2 && state.status !== "playing" ? (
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
          ) : (
            !state.player2 && (
              <button
                type="button"
                onClick={() => {
                  setPlayMode("solo");
                  startSoloMatch(targetScore);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#1B1B21] hover:bg-[#24242C] border border-[#FACC15]/40 text-[#FACC15] font-semibold"
              >
                <Bot className="w-3.5 h-3.5" /> Play Solo vs Bot
              </button>
            )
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
          onContextMenu={(e) => e.preventDefault()}
          className="max-w-full max-h-full aspect-[8/5] rounded-xl shadow-2xl border border-white/[0.08] touch-none cursor-crosshair"
        />

        {displayStatus === "idle" && isSolo && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="pointer-events-auto studio-surface rounded-2xl p-6 text-center space-y-3 border border-[#EF233C]/40 max-w-xs w-full shadow-2xl">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#FACC15]">
                Solo Practice Arena
              </span>
              <h4 className="text-base font-bold text-[#F5F5F7]">
                Table Tennis vs Smart AI
              </h4>
              <p className="text-xs text-[#9E9EA9]">
                Move mouse cursor to control your paddle. Left-click to smash, Right-click for high spin lob.
              </p>
              <button
                type="button"
                onClick={() => startSoloMatch(targetScore)}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-fiery text-white text-xs font-semibold"
              >
                <Play className="w-3.5 h-3.5" /> Play Now
              </button>
            </div>
          </div>
        )}

        {displayStatus === "finished" && displayWinner && (
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="studio-surface rounded-2xl p-6 text-center space-y-3 border border-[#EF233C]/40 max-w-xs w-full">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#EF233C]">
                Match Complete
              </span>
              <h4 className="text-lg font-bold text-[#F5F5F7]">
                {displayWinner === 1 ? displayP1Name : displayP2Name} Wins
              </h4>
              <p className="text-sm font-mono tabular-nums text-[#9E9EA9]">
                {displayS1} – {displayS2}
              </p>
              <button
                onClick={() =>
                  isSolo ? startSoloMatch(targetScore) : onStart(targetScore)
                }
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-fiery text-white text-xs font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Instant Rematch
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Non-Blocking Bottom Control Bar with Live Input Feedback */}
      <div className="px-4 py-2 border-t border-white/[0.06] bg-[#141418] flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[10px] text-[#9E9EA9]">
          Mouse: Move | Left Click: Smash/Serve | Right Click: Lob/Block | WASD/Arrows · Space · Shift
        </span>
        <div className="flex items-center gap-1.5 font-mono text-[9px]">
          <span
            className={`px-1.5 py-0.5 rounded border transition-colors ${
              activeInputs.cursor
                ? "bg-[#EF233C]/20 border-[#EF233C] text-[#F5F5F7]"
                : "bg-[#0E0E11] border-white/[0.08] text-[#5E5E69]"
            }`}
          >
            CURSOR
          </span>
          <span
            className={`px-1.5 py-0.5 rounded border transition-colors ${
              activeInputs.lmb
                ? "bg-[#EF233C] border-[#EF233C] text-white"
                : "bg-[#0E0E11] border-white/[0.08] text-[#5E5E69]"
            }`}
          >
            LMB SMASH
          </span>
          <span
            className={`px-1.5 py-0.5 rounded border transition-colors ${
              activeInputs.rmb
                ? "bg-[#FACC15] border-[#FACC15] text-[#070709] font-semibold"
                : "bg-[#0E0E11] border-white/[0.08] text-[#5E5E69]"
            }`}
          >
            RMB LOB
          </span>
          <span
            className={`px-1.5 py-0.5 rounded border transition-colors ${
              activeInputs.keys
                ? "bg-[#1B1B21] border-[#F5F5F7]/40 text-[#F5F5F7]"
                : "bg-[#0E0E11] border-white/[0.08] text-[#5E5E69]"
            }`}
          >
            KEYS
          </span>
        </div>
      </div>
    </div>
  );
}
