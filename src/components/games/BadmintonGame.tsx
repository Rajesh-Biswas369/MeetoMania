"use client";

import React, { useEffect, useRef, useState } from "react";
import type { BadmintonState } from "@/types/socket";
import { playScoreChime } from "@/lib/audioChime";
import { Bot, Play, RotateCcw, Users, X } from "lucide-react";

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
    shotType?: "smash" | "clear";
  }) => void;
  onClose: () => void;
}

const LOGICAL_W = 900;
const LOGICAL_H = 500;
const FLOOR_Y = 445;
const NET_X = 450;
const NET_TOP_Y = 305;

interface SoloBadmintonState {
  status: "idle" | "playing" | "finished";
  p1: BadmintonState["p1"];
  p2: BadmintonState["p2"];
  shuttle: BadmintonState["shuttle"];
  score1: number;
  score2: number;
  targetScore: number;
  server: 1 | 2;
  winner: 1 | 2 | null;
  pointPauseUntil: number;
}

function createFreshSoloBadminton(status: "idle" | "playing" = "playing"): SoloBadmintonState {
  return {
    status,
    p1: { x: 200, y: FLOOR_Y, vx: 0, vy: 0, swinging: false, swingTimer: 0 },
    p2: { x: 700, y: FLOOR_Y, vx: 0, vy: 0, swinging: false, swingTimer: 0 },
    shuttle: { x: 226, y: FLOOR_Y - 72, vx: 0, vy: 0, lastHitBy: null },
    score1: 0,
    score2: 0,
    targetScore: 11,
    server: 1,
    winner: null,
    pointPauseUntil: Date.now() + 250,
  };
}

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

  const soloRef = useRef<SoloBadmintonState>(createFreshSoloBadminton("idle"));
  const prevScoreRef = useRef({ s1: state.score1, s2: state.score2 });
  const autoClaimedRef = useRef(false);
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
    if (state.status === "playing" && state.player1 && state.player2) {
      setPlayMode("online");
    }
  }, [state.status, state.player1, state.player2]);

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

  const getCourtClampedX = (rawX: number, seat: 1 | 2) => {
    const minX = seat === 1 ? 45 : NET_X + 38;
    const maxX = seat === 1 ? NET_X - 38 : LOGICAL_W - 45;
    return Math.max(minX, Math.min(maxX, rawX));
  };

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

  const startSoloMatch = () => {
    const fresh = createFreshSoloBadminton("playing");
    soloRef.current = fresh;
    localXRef.current = fresh.p1.x;
    visualShuttleRef.current = { x: fresh.shuttle.x, y: fresh.shuttle.y };
    shuttleTrailRef.current = [];
    setSoloUi({ status: "playing", score1: 0, score2: 0, winner: null });
  };

  const performSoloHit = (
    bd: SoloBadmintonState,
    side: 1 | 2,
    aimY: number | null,
    shotType: "smash" | "clear"
  ) => {
    const player = side === 1 ? bd.p1 : bd.p2;
    if (player.swingTimer === 0) {
      player.swinging = true;
      player.swingTimer = 14;
    }

    const s = bd.shuttle;
    if (s.lastHitBy === null && bd.server === side) {
      bd.pointPauseUntil = Date.now();
    }

    const racketX = player.x + (side === 1 ? 24 : -24);
    const racketY = player.y - 58;
    const dist = Math.hypot(s.x - racketX, s.y - racketY);

    if (dist <= 116 && Date.now() >= bd.pointPauseUntil) {
      const dir = side === 1 ? 1 : -1;
      const forceClear = shotType === "clear";
      const isJumpSmash =
        !forceClear &&
        ((player.y < FLOOR_Y - 22 && s.y < NET_TOP_Y + 35) ||
          (aimY !== null && aimY > 340 && s.y < NET_TOP_Y - 10));

      if (forceClear) {
        s.vx = dir * 13.8;
        s.vy = -15.2;
      } else if (isJumpSmash) {
        s.vx = dir * 18.5;
        s.vy = 5.5;
      } else if ((aimY !== null && aimY < 190) || s.y < player.y - 78) {
        s.vx = dir * 14.2;
        s.vy = -14.8;
      } else {
        s.vx = dir * 15.8;
        s.vy =
          aimY !== null
            ? Math.max(-13.8, Math.min(-7.2, (aimY - s.y) * 0.04 - 9.2))
            : -10.2;
      }
      s.lastHitBy = side;
    }
  };

  const triggerPrimaryAction = (targetX: number, aimY: number) => {
    flashInput("lmb");
    if (playModeRef.current === "solo") {
      const bd = soloRef.current;
      if (bd.status !== "playing") {
        startSoloMatch();
        return;
      }
      bd.p1.x = getCourtClampedX(targetX, 1);
      performSoloHit(bd, 1, aimY, "smash");
      return;
    }

    if (!mySeat || stateRef.current.status !== "playing") return;
    onInput({ targetX, aimY, swing: true, shotType: "smash" });
  };

  const triggerSecondaryAction = (targetX: number, aimY: number) => {
    flashInput("rmb");
    if (playModeRef.current === "solo") {
      const bd = soloRef.current;
      if (bd.status !== "playing") {
        startSoloMatch();
        return;
      }
      bd.p1.x = getCourtClampedX(targetX, 1);
      if (bd.p1.y >= FLOOR_Y - 2) {
        bd.p1.vy = -13.5;
      }
      performSoloHit(bd, 1, aimY, "clear");
      return;
    }

    if (!mySeat || stateRef.current.status !== "playing") return;
    onInput({ targetX, aimY, jump: true, swing: true, shotType: "clear" });
  };

  // Keyboard listeners (WASD / Arrows / Space / Shift)
  useEffect(() => {
    const emitMove = (jump = false, swing = false, shotType?: "smash" | "clear") => {
      const vx = (keysRef.current.right ? 6.5 : 0) - (keysRef.current.left ? 6.5 : 0);
      if (playModeRef.current === "solo") {
        const bd = soloRef.current;
        bd.p1.vx = vx;
        if (jump && bd.p1.y >= FLOOR_Y - 2) bd.p1.vy = -13.5;
        if (swing) performSoloHit(bd, 1, cursorPosRef.current.y || 240, shotType || "smash");
        return;
      }
      if (!mySeat) return;
      onInput({ vx, jump, swing, shotType });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (
        e.repeat &&
        (e.key === " " || e.key === "w" || e.key === "W" || e.key === "ArrowUp" || e.key === "Shift")
      ) {
        return;
      }
      if (e.key === "a" || e.key === "A" || e.key === "ArrowLeft") {
        useCursorXRef.current = false;
        keysRef.current.left = true;
        flashInput("keys");
        emitMove();
      } else if (e.key === "d" || e.key === "D" || e.key === "ArrowRight") {
        useCursorXRef.current = false;
        keysRef.current.right = true;
        flashInput("keys");
        emitMove();
      } else if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") {
        e.preventDefault();
        flashInput("keys");
        emitMove(true, false);
      } else if (e.key === " ") {
        e.preventDefault();
        flashInput("keys");
        emitMove(false, true, "smash");
      } else if (e.key === "Shift") {
        e.preventDefault();
        flashInput("keys");
        emitMove(true, true, "clear");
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
  }, [mySeat, onInput]); // eslint-disable-line react-hooks/exhaustive-deps

  // Main 60fps Game & Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const stepSoloPhysics = (dtScale: number) => {
      const bd = soloRef.current;
      if (bd.status !== "playing") return;

      const updatePlayer = (p: BadmintonState["p1"], minX: number, maxX: number) => {
        p.x = Math.max(minX, Math.min(maxX, p.x + p.vx * dtScale));
        p.vy += 0.65 * dtScale;
        p.y += p.vy * dtScale;
        if (p.y >= FLOOR_Y) {
          p.y = FLOOR_Y;
          p.vy = 0;
        }
        if (p.swingTimer > 0) {
          p.swingTimer = Math.max(0, p.swingTimer - 1);
          if (p.swingTimer === 0) p.swinging = false;
        }
      };

      if (useCursorXRef.current) {
        bd.p1.x = localXRef.current;
        bd.p1.vx = 0;
      }

      // Smart AI Bot (P2)
      const s = bd.shuttle;
      const now = Date.now();
      const botTargetX =
        s.x >= NET_X - 40
          ? getCourtClampedX(s.x + 28, 2)
          : 675;
      const dxBot = botTargetX - bd.p2.x;
      bd.p2.vx = Math.abs(dxBot) > 8 ? Math.sign(dxBot) * 5.2 : 0;

      updatePlayer(bd.p1, 45, NET_X - 38);
      updatePlayer(bd.p2, NET_X + 38, LOGICAL_W - 45);
      if (useCursorXRef.current) localXRef.current = bd.p1.x;

      if (now < bd.pointPauseUntil) return;

      if (s.lastHitBy === null && s.vx === 0 && s.vy === 0) {
        const serverP = bd.server === 1 ? bd.p1 : bd.p2;
        s.x = serverP.x + (bd.server === 1 ? 26 : -26);
        s.y = serverP.y - 72;
        if (bd.server === 2) {
          setTimeout(() => {
            if (soloRef.current.status === "playing" && soloRef.current.shuttle.lastHitBy === null) {
              performSoloHit(soloRef.current, 2, 230, "clear");
            }
          }, 220);
        }
        return;
      }

      const drag = Math.pow(0.962, dtScale);
      s.vx *= drag;
      s.vy = s.vy * drag + 0.34 * dtScale;
      s.x += s.vx * dtScale;
      s.y += s.vy * dtScale;

      if (s.y < 18) {
        s.y = 18;
        s.vy = Math.abs(s.vy) * 0.4;
      }
      if (s.x < 16) {
        s.x = 16;
        s.vx = Math.abs(s.vx) * 0.6;
      } else if (s.x > LOGICAL_W - 16) {
        s.x = LOGICAL_W - 16;
        s.vx = -Math.abs(s.vx) * 0.6;
      }

      if (Math.abs(s.x - NET_X) < 10 && s.y >= NET_TOP_Y) {
        if (s.y <= NET_TOP_Y + 12 && s.vy > 0) {
          s.y = NET_TOP_Y - 2;
          s.vy = -Math.abs(s.vy) * 0.35;
        } else {
          s.vx = -s.vx * 0.45;
          s.x = s.x < NET_X ? NET_X - 11 : NET_X + 11;
        }
      }

      // Smart AI Bot return check
      if (s.lastHitBy !== 2 && s.x >= NET_X + 20) {
        const botDist = Math.hypot(s.x - (bd.p2.x - 24), s.y - (bd.p2.y - 58));
        if (botDist <= 96 && bd.p2.swingTimer === 0) {
          if (s.y < NET_TOP_Y - 15 && bd.p2.y >= FLOOR_Y - 2 && Math.random() > 0.45) {
            bd.p2.vy = -12.5;
          }
          performSoloHit(bd, 2, 210 + Math.random() * 140, Math.random() > 0.35 ? "smash" : "clear");
        }
      }

      const resetPoint = (server: 1 | 2) => {
        bd.server = server;
        bd.p1 = { x: 200, y: FLOOR_Y, vx: 0, vy: 0, swinging: false, swingTimer: 0 };
        bd.p2 = { x: 700, y: FLOOR_Y, vx: 0, vy: 0, swinging: false, swingTimer: 0 };
        localXRef.current = 200;
        bd.shuttle = {
          x: server === 1 ? 226 : 674,
          y: FLOOR_Y - 72,
          vx: 0,
          vy: 0,
          lastHitBy: null,
        };
        bd.pointPauseUntil = Date.now() + 350;
      };

      if (s.y >= FLOOR_Y - 6) {
        playScoreChime();
        if (s.x < NET_X) {
          bd.score2 += 1;
          if (bd.score2 >= bd.targetScore) {
            bd.status = "finished";
            bd.winner = 2;
          } else {
            resetPoint(2);
          }
        } else {
          bd.score1 += 1;
          if (bd.score1 >= bd.targetScore) {
            bd.status = "finished";
            bd.winner = 1;
          } else {
            resetPoint(1);
          }
        }
        setSoloUi({
          status: bd.status,
          score1: bd.score1,
          score2: bd.score2,
          winner: bd.winner,
        });
      }
    };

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
      ctx.roundRect(p.x - 14, p.y - 46, 28, 46, 10);
      ctx.fill();

      ctx.fillStyle = "#F5F5F7";
      ctx.beginPath();
      ctx.arc(p.x, p.y - 58, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(p.x + dir * 12, p.y - 36);
      const baseAngle = side === 1 ? -0.55 : 0.55;
      const swingOffset = p.swinging ? dir * 1.15 : 0;
      ctx.rotate(baseAngle + swingOffset);

      ctx.strokeStyle = "#F5F5F7";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -28);
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, -39, 9, 13, 0, 0, Math.PI * 2);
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

      ctx.fillStyle = "#FACC15";
      ctx.beginPath();
      ctx.moveTo(-2, 0);
      ctx.lineTo(-14, -8);
      ctx.lineTo(-14, 8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#F5F5F7";
      ctx.beginPath();
      ctx.arc(2, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const render = (nowTs: number) => {
      const dtScale = Math.min(2, Math.max(0.4, (nowTs - lastTs) / 20));
      lastTs = nowTs;

      const isSolo = playModeRef.current === "solo";
      if (isSolo) {
        stepSoloPhysics(dtScale);
      }

      const s = isSolo ? soloRef.current : stateRef.current;
      const vs = visualShuttleRef.current;
      if (isSolo) {
        vs.x = s.shuttle.x;
        vs.y = s.shuttle.y;
      } else {
        vs.x += (s.shuttle.x - vs.x) * 0.5;
        vs.y += (s.shuttle.y - vs.y) * 0.5;
      }

      if (s.status === "playing" && Math.hypot(s.shuttle.vx, s.shuttle.vy) > 5) {
        shuttleTrailRef.current.push({ x: vs.x, y: vs.y });
        if (shuttleTrailRef.current.length > 8) shuttleTrailRef.current.shift();
      } else if (shuttleTrailRef.current.length > 0) {
        shuttleTrailRef.current.shift();
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#0B0B0E";
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

        ctx.fillStyle = "#141418";
        ctx.fillRect(0, FLOOR_Y, LOGICAL_W, LOGICAL_H - FLOOR_Y);

        ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(28, FLOOR_Y + 2);
        ctx.lineTo(LOGICAL_W - 28, FLOOR_Y + 2);
        ctx.stroke();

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
          (isSolo || mySeat === 1) && useCursorXRef.current
            ? { ...s.p1, x: localXRef.current }
            : s.p1;
        const p2Render =
          !isSolo && mySeat === 2 && useCursorXRef.current
            ? { ...s.p2, x: localXRef.current }
            : s.p2;

        drawPlayer(ctx, p1Render, 1, "#EF233C");
        drawPlayer(ctx, p2Render, 2, "#FACC15");
        drawShuttle(ctx, vs.x, vs.y, s.shuttle.vx, s.shuttle.vy);

        if ((isSolo || mySeat) && s.status === "playing" && cursorPosRef.current.active) {
          const { x: cx, y: cy } = cursorPosRef.current;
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
  }, [mySeat]);

  const moveToClientPoint = (clientX: number, clientY: number) => {
    const coords = getCanvasCoords(clientX, clientY);
    if (!coords) return null;
    cursorPosRef.current = { x: coords.x, y: coords.y, active: true };
    const effectiveSeat: 1 | 2 | null = playModeRef.current === "solo" ? 1 : mySeat;
    if (!effectiveSeat) return null;

    const clampedX = getCourtClampedX(coords.x, effectiveSeat);
    localXRef.current = clampedX;
    useCursorXRef.current = true;
    flashInput("cursor");

    if (playModeRef.current === "solo") {
      if (soloRef.current.status === "playing") {
        soloRef.current.p1.x = clampedX;
        soloRef.current.p1.vx = 0;
      }
      return { clampedX, aimY: coords.y };
    }

    if (stateRef.current.status === "playing") {
      const now = performance.now();
      if (now - lastMoveEmitRef.current >= 16) {
        lastMoveEmitRef.current = now;
        onInput({ targetX: clampedX });
      }
    }
    return { clampedX, aimY: coords.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    moveToClientPoint(e.clientX, e.clientY);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const coords = moveToClientPoint(e.clientX, e.clientY);
    const effectiveSeat: 1 | 2 | null = playMode === "solo" ? 1 : mySeat;
    const targetX = coords?.clampedX ?? localXRef.current;
    const aimY = coords?.aimY ?? cursorPosRef.current.y;
    if (!effectiveSeat) return;

    if (e.button === 0) {
      triggerPrimaryAction(targetX, aimY);
    } else if (e.button === 2) {
      triggerSecondaryAction(targetX, aimY);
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
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#F5F5F7]">
            Badminton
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

      {/* Seat / Action Bar */}
      <div className="px-4 py-2 border-b border-white/[0.06] bg-[#0E0E11] flex flex-wrap items-center justify-between gap-2 text-xs">
        {isSolo ? (
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-[#EF233C]/15 border border-[#EF233C]/40 text-[#F5F5F7] font-medium">
              Left Court: You (Cursor + Mouse)
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#FACC15]/10 border border-[#FACC15]/30 text-[#FACC15] font-medium">
              Right Court: Smart AI Bot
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
        )}

        <div className="flex items-center gap-2">
          {isSolo ? (
            <button
              type="button"
              onClick={startSoloMatch}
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
          ) : (
            !state.player2 && (
              <button
                type="button"
                onClick={() => {
                  setPlayMode("solo");
                  startSoloMatch();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#1B1B21] hover:bg-[#24242C] border border-[#FACC15]/40 text-[#FACC15] font-semibold"
              >
                <Bot className="w-3.5 h-3.5" /> Play Solo vs Bot
              </button>
            )
          )}
        </div>
      </div>

      {/* Canvas Arena */}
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

        {displayStatus === "idle" && isSolo && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="pointer-events-auto studio-surface rounded-2xl p-6 text-center space-y-3 border border-[#EF233C]/40 max-w-xs w-full shadow-2xl">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#FACC15]">
                Solo Practice Court
              </span>
              <h4 className="text-base font-bold text-[#F5F5F7]">
                Badminton vs Smart AI
              </h4>
              <p className="text-xs text-[#9E9EA9]">
                Move mouse cursor across your court. Left-click to serve/smash, Right-click to jump &amp; clear.
              </p>
              <button
                type="button"
                onClick={startSoloMatch}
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
                onClick={() => (isSolo ? startSoloMatch() : onStart())}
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
          Mouse: Move | Left Click: Smash/Serve | Right Click: Jump/Clear | WASD/Arrows · Space · Shift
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
            RMB CLEAR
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
