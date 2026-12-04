import type { Server, Socket } from "socket.io";
import {
  createInitialBadminton,
  createInitialTableTennis,
  getRoom,
  type RoomRuntimeState,
} from "./roomStore";

const TT_WIDTH = 800;
const TT_HEIGHT = 500;
const TT_PADDLE_H = 88;
const TT_PADDLE_MARGIN = 28;
const TT_BALL_R = 8;

const BD_WIDTH = 900;
const BD_FLOOR_Y = 445;
const BD_NET_X = 450;
const BD_NET_TOP_Y = 305;

function resetTTBall(room: RoomRuntimeState, towards: 1 | 2): void {
  const tt = room.tableTennis;
  tt.ballX = TT_WIDTH / 2;
  tt.ballY = TT_HEIGHT / 2;
  const speed = 5.4;
  const angle = (Math.random() - 0.5) * 0.7;
  tt.ballVX = (towards === 1 ? -1 : 1) * speed * Math.cos(angle);
  tt.ballVY = speed * Math.sin(angle);
  tt.ballSpin = 0;
  tt.servePauseUntil = Date.now() + 450;
}

function resetBadmintonPoint(room: RoomRuntimeState, server: 1 | 2): void {
  const bd = room.badminton;
  bd.server = server;
  bd.p1 = { x: 200, y: BD_FLOOR_Y, vx: 0, vy: 0, swinging: false, swingTimer: 0 };
  bd.p2 = { x: 700, y: BD_FLOOR_Y, vx: 0, vy: 0, swinging: false, swingTimer: 0 };
  bd.shuttle = {
    x: server === 1 ? 230 : 670,
    y: 310,
    vx: 0,
    vy: 0,
    lastHitBy: null,
  };
  bd.pointPauseUntil = Date.now() + 350;
}

function stepTableTennis(room: RoomRuntimeState): boolean {
  const tt = room.tableTennis;
  if (tt.status !== "playing") return false;

  if (Date.now() < tt.servePauseUntil) {
    return true;
  }

  tt.ballVY += tt.ballSpin * 0.04;
  tt.ballX += tt.ballVX;
  tt.ballY += tt.ballVY;

  if (tt.ballY - TT_BALL_R <= 12) {
    tt.ballY = 12 + TT_BALL_R;
    tt.ballVY = Math.abs(tt.ballVY);
  } else if (tt.ballY + TT_BALL_R >= TT_HEIGHT - 12) {
    tt.ballY = TT_HEIGHT - 12 - TT_BALL_R;
    tt.ballVY = -Math.abs(tt.ballVY);
  }

  const p1X = TT_PADDLE_MARGIN;
  if (
    tt.ballVX < 0 &&
    tt.ballX - TT_BALL_R <= p1X + 12 &&
    tt.ballX - TT_BALL_R >= p1X - 10 &&
    tt.ballY >= tt.p1Y - TT_PADDLE_H / 2 - 8 &&
    tt.ballY <= tt.p1Y + TT_PADDLE_H / 2 + 8
  ) {
    const offset = (tt.ballY - tt.p1Y) / (TT_PADDLE_H / 2);
    const swingActive = (tt.p1SwingUntil ?? 0) >= Date.now();
    const speed = swingActive
      ? Math.min(15.2, Math.hypot(tt.ballVX, tt.ballVY) * 1.18 + 1.2)
      : Math.min(13.5, Math.hypot(tt.ballVX, tt.ballVY) * 1.055 + 0.15);
    const bounceAngle = offset * (Math.PI / 3.2);
    tt.ballVX = Math.abs(speed * Math.cos(bounceAngle));
    tt.ballVY = speed * Math.sin(bounceAngle) + tt.p1VY * 0.18;
    tt.ballSpin = tt.p1VY * 0.08 + offset * 0.4;
    tt.ballX = p1X + 12 + TT_BALL_R;
  }

  const p2X = TT_WIDTH - TT_PADDLE_MARGIN;
  if (
    tt.ballVX > 0 &&
    tt.ballX + TT_BALL_R >= p2X - 12 &&
    tt.ballX + TT_BALL_R <= p2X + 10 &&
    tt.ballY >= tt.p2Y - TT_PADDLE_H / 2 - 8 &&
    tt.ballY <= tt.p2Y + TT_PADDLE_H / 2 + 8
  ) {
    const offset = (tt.ballY - tt.p2Y) / (TT_PADDLE_H / 2);
    const swingActive = (tt.p2SwingUntil ?? 0) >= Date.now();
    const speed = swingActive
      ? Math.min(15.2, Math.hypot(tt.ballVX, tt.ballVY) * 1.18 + 1.2)
      : Math.min(13.5, Math.hypot(tt.ballVX, tt.ballVY) * 1.055 + 0.15);
    const bounceAngle = offset * (Math.PI / 3.2);
    tt.ballVX = -Math.abs(speed * Math.cos(bounceAngle));
    tt.ballVY = speed * Math.sin(bounceAngle) + tt.p2VY * 0.18;
    tt.ballSpin = tt.p2VY * 0.08 + offset * 0.4;
    tt.ballX = p2X - 12 - TT_BALL_R;
  }

  tt.p1VY *= 0.75;
  tt.p2VY *= 0.75;

  if (tt.ballX < 0) {
    tt.score2 += 1;
    if (tt.score2 >= tt.targetScore) {
      tt.status = "finished";
      tt.winner = 2;
    } else {
      resetTTBall(room, 1);
    }
  } else if (tt.ballX > TT_WIDTH) {
    tt.score1 += 1;
    if (tt.score1 >= tt.targetScore) {
      tt.status = "finished";
      tt.winner = 1;
    } else {
      resetTTBall(room, 2);
    }
  }

  return true;
}

function stepBadminton(room: RoomRuntimeState): boolean {
  const bd = room.badminton;
  if (bd.status !== "playing") return false;

  const updatePlayer = (p: typeof bd.p1, minX: number, maxX: number) => {
    p.x = Math.max(minX, Math.min(maxX, p.x + p.vx));
    p.vy += 0.65;
    p.y += p.vy;
    if (p.y >= BD_FLOOR_Y) {
      p.y = BD_FLOOR_Y;
      p.vy = 0;
    }
    if (p.swingTimer > 0) {
      p.swingTimer -= 1;
      if (p.swingTimer === 0) p.swinging = false;
    }
  };

  updatePlayer(bd.p1, 45, BD_NET_X - 38);
  updatePlayer(bd.p2, BD_NET_X + 38, BD_WIDTH - 45);

  if (Date.now() < bd.pointPauseUntil) {
    return true;
  }

  const s = bd.shuttle;

  if (s.lastHitBy === null && s.vx === 0 && s.vy === 0) {
    const serverP = bd.server === 1 ? bd.p1 : bd.p2;
    s.x = serverP.x + (bd.server === 1 ? 26 : -26);
    s.y = serverP.y - 72;
    return true;
  }

  const drag = 0.962;
  s.vx *= drag;
  s.vy = s.vy * drag + 0.34;
  s.x += s.vx;
  s.y += s.vy;

  if (s.y < 18) {
    s.y = 18;
    s.vy = Math.abs(s.vy) * 0.4;
  }

  if (s.x < 16) {
    s.x = 16;
    s.vx = Math.abs(s.vx) * 0.6;
  } else if (s.x > BD_WIDTH - 16) {
    s.x = BD_WIDTH - 16;
    s.vx = -Math.abs(s.vx) * 0.6;
  }

  if (Math.abs(s.x - BD_NET_X) < 10 && s.y >= BD_NET_TOP_Y) {
    if (s.y <= BD_NET_TOP_Y + 12 && s.vy > 0) {
      s.y = BD_NET_TOP_Y - 2;
      s.vy = -Math.abs(s.vy) * 0.35;
    } else {
      s.vx = -s.vx * 0.45;
      s.x = s.x < BD_NET_X ? BD_NET_X - 11 : BD_NET_X + 11;
    }
  }

  if (s.y >= BD_FLOOR_Y - 6) {
    if (s.x < BD_NET_X) {
      bd.score2 += 1;
      if (bd.score2 >= bd.targetScore) {
        bd.status = "finished";
        bd.winner = 2;
      } else {
        resetBadmintonPoint(room, 2);
      }
    } else {
      bd.score1 += 1;
      if (bd.score1 >= bd.targetScore) {
        bd.status = "finished";
        bd.winner = 1;
      } else {
        resetBadmintonPoint(room, 1);
      }
    }
  }

  return true;
}

function ensureGameLoop(io: Server, room: RoomRuntimeState): void {
  if (room.gameInterval) return;

  room.gameInterval = setInterval(() => {
    let anyActive = false;

    if (room.stageMode === "table-tennis" && room.tableTennis.status === "playing") {
      anyActive = stepTableTennis(room);
      io.to(`room:${room.roomCode}`).emit("game:tt-state", room.tableTennis);
    }

    if (room.stageMode === "badminton" && room.badminton.status === "playing") {
      anyActive = stepBadminton(room);
      io.to(`room:${room.roomCode}`).emit("game:bd-state", room.badminton);
    }

    if (!anyActive && room.gameInterval) {
      clearInterval(room.gameInterval);
      room.gameInterval = null;
    }
  }, 20);
}

export function registerGameHandlers(io: Server, socket: Socket): void {
  socket.on(
    "game:tt-seat",
    (payload: { roomCode: string; seat: 1 | 2 | null }) => {
      const room = getRoom(payload.roomCode);
      const peer = room?.peers.get(socket.id);
      if (!room || !peer) return;

      if (
        room.pomodoro.gamesLockedInFocus &&
        room.pomodoro.phase === "work" &&
        room.pomodoro.isRunning
      ) {
        socket.emit("game:locked", {
          reason: "Games are locked during active Pomodoro Focus mode.",
        });
        return;
      }

      const tt = room.tableTennis;
      if (tt.player1?.socketId === socket.id) tt.player1 = null;
      if (tt.player2?.socketId === socket.id) tt.player2 = null;

      if (payload.seat === 1 && !tt.player1) {
        tt.player1 = { socketId: socket.id, name: peer.name, mateId: peer.mateId };
      } else if (payload.seat === 2 && !tt.player2) {
        tt.player2 = { socketId: socket.id, name: peer.name, mateId: peer.mateId };
      }

      if (!tt.player1 || !tt.player2) {
        tt.status = "waiting";
      }

      io.to(`room:${room.roomCode}`).emit("game:tt-state", tt);
    }
  );

  socket.on(
    "game:tt-start",
    (payload: { roomCode: string; targetScore?: 7 | 11 }) => {
      const room = getRoom(payload.roomCode);
      if (!room) return;
      const tt = room.tableTennis;
      if (!tt.player1 || !tt.player2) return;

      const p1 = tt.player1;
      const p2 = tt.player2;
      const fresh = createInitialTableTennis();
      fresh.player1 = p1;
      fresh.player2 = p2;
      fresh.targetScore = payload.targetScore === 11 ? 11 : 7;
      fresh.status = "playing";
      room.tableTennis = fresh;
      resetTTBall(room, 1);
      ensureGameLoop(io, room);
      io.to(`room:${room.roomCode}`).emit("game:tt-state", room.tableTennis);
    }
  );

  socket.on("game:tt-paddle", (payload: { roomCode: string; y: number }) => {
    const room = getRoom(payload.roomCode);
    if (!room) return;
    const tt = room.tableTennis;
    const clampedY = Math.max(TT_PADDLE_H / 2 + 12, Math.min(TT_HEIGHT - TT_PADDLE_H / 2 - 12, payload.y));

    if (tt.player1?.socketId === socket.id) {
      tt.p1VY = clampedY - tt.p1Y;
      tt.p1Y = clampedY;
    } else if (tt.player2?.socketId === socket.id) {
      tt.p2VY = clampedY - tt.p2Y;
      tt.p2Y = clampedY;
    }
  });

  socket.on(
    "game:tt-shoot",
    (payload: { roomCode: string; aimY?: number; power?: "smash" | "lob" }) => {
      const room = getRoom(payload.roomCode);
      if (!room || room.tableTennis.status !== "playing") return;
      const tt = room.tableTennis;

      let side: 1 | 2 | null = null;
      if (tt.player1?.socketId === socket.id) side = 1;
      else if (tt.player2?.socketId === socket.id) side = 2;
      if (!side) return;

      const now = Date.now();
      const isLob = payload.power === "lob";
      const windowMs = isLob ? 260 : 190;
      if (side === 1) {
        tt.p1SwingUntil = now + windowMs;
      } else {
        tt.p2SwingUntil = now + windowMs;
      }

      // Allow left/right click to immediately release serve pause when serving
      if (now < tt.servePauseUntil) {
        tt.servePauseUntil = now;
      }

      const paddleX = side === 1 ? TT_PADDLE_MARGIN : TT_WIDTH - TT_PADDLE_MARGIN;
      const paddleY = side === 1 ? tt.p1Y : tt.p2Y;
      const inHorizontalWindow =
        side === 1
          ? tt.ballX >= paddleX - 18 && tt.ballX <= paddleX + (isLob ? 115 : 95)
          : tt.ballX <= paddleX + 18 && tt.ballX >= paddleX - (isLob ? 115 : 95);
      const inVerticalWindow =
        Math.abs(tt.ballY - paddleY) <= TT_PADDLE_H / 2 + (isLob ? 48 : 34);

      if (inHorizontalWindow && inVerticalWindow) {
        const targetX = side === 1 ? TT_WIDTH - TT_PADDLE_MARGIN : TT_PADDLE_MARGIN;
        const clampedAimY =
          typeof payload.aimY === "number" && Number.isFinite(payload.aimY)
            ? Math.max(24, Math.min(TT_HEIGHT - 24, payload.aimY))
            : paddleY + (tt.ballY - paddleY) * 1.6;
        const dx = targetX - tt.ballX;
        const dy = clampedAimY - tt.ballY;
        const dist = Math.hypot(dx, dy) || 1;
        const speed = isLob ? 8.2 : 14.2;
        tt.ballVX = (dx / dist) * speed;
        tt.ballVY = (dy / dist) * speed + (isLob ? -2.2 : 0);
        tt.ballSpin = isLob
          ? -0.95
          : Math.max(-1.2, Math.min(1.2, (clampedAimY - paddleY) * 0.012));
        tt.ballX =
          side === 1
            ? Math.max(tt.ballX, paddleX + 14 + TT_BALL_R)
            : Math.min(tt.ballX, paddleX - 14 - TT_BALL_R);
      }

      io.to(`room:${room.roomCode}`).emit("game:tt-state", tt);
    }
  );

  socket.on(
    "game:bd-seat",
    (payload: { roomCode: string; seat: 1 | 2 | null }) => {
      const room = getRoom(payload.roomCode);
      const peer = room?.peers.get(socket.id);
      if (!room || !peer) return;

      if (
        room.pomodoro.gamesLockedInFocus &&
        room.pomodoro.phase === "work" &&
        room.pomodoro.isRunning
      ) {
        socket.emit("game:locked", {
          reason: "Games are locked during active Pomodoro Focus mode.",
        });
        return;
      }

      const bd = room.badminton;
      if (bd.player1?.socketId === socket.id) bd.player1 = null;
      if (bd.player2?.socketId === socket.id) bd.player2 = null;

      if (payload.seat === 1 && !bd.player1) {
        bd.player1 = { socketId: socket.id, name: peer.name, mateId: peer.mateId };
      } else if (payload.seat === 2 && !bd.player2) {
        bd.player2 = { socketId: socket.id, name: peer.name, mateId: peer.mateId };
      }

      if (!bd.player1 || !bd.player2) {
        bd.status = "waiting";
      }

      io.to(`room:${room.roomCode}`).emit("game:bd-state", bd);
    }
  );

  socket.on("game:bd-start", (payload: { roomCode: string }) => {
    const room = getRoom(payload.roomCode);
    if (!room) return;
    const bd = room.badminton;
    if (!bd.player1 || !bd.player2) return;

    const p1 = bd.player1;
    const p2 = bd.player2;
    const fresh = createInitialBadminton();
    fresh.player1 = p1;
    fresh.player2 = p2;
    fresh.status = "playing";
    room.badminton = fresh;
    resetBadmintonPoint(room, 1);
    ensureGameLoop(io, room);
    io.to(`room:${room.roomCode}`).emit("game:bd-state", room.badminton);
  });

  socket.on(
    "game:bd-input",
    (payload: {
      roomCode: string;
      vx?: number;
      targetX?: number;
      aimY?: number;
      jump?: boolean;
      swing?: boolean;
      shotType?: "smash" | "clear";
    }) => {
      const room = getRoom(payload.roomCode);
      if (!room || room.badminton.status !== "playing") return;
      const bd = room.badminton;

      let side: 1 | 2 | null = null;
      if (bd.player1?.socketId === socket.id) side = 1;
      else if (bd.player2?.socketId === socket.id) side = 2;
      if (!side) return;

      const player = side === 1 ? bd.p1 : bd.p2;
      if (typeof payload.targetX === "number" && Number.isFinite(payload.targetX)) {
        const minX = side === 1 ? 45 : BD_NET_X + 38;
        const maxX = side === 1 ? BD_NET_X - 38 : BD_WIDTH - 45;
        player.x = Math.max(minX, Math.min(maxX, payload.targetX));
        player.vx = 0;
      } else {
        player.vx = Math.max(-7, Math.min(7, payload.vx || 0));
      }

      if (payload.jump && player.y >= BD_FLOOR_Y - 2) {
        player.vy = -13.5;
      }

      if (payload.swing && player.swingTimer === 0) {
        player.swinging = true;
        player.swingTimer = 14;

        const s = bd.shuttle;
        if (s.lastHitBy === null && bd.server === side && Date.now() < bd.pointPauseUntil) {
          bd.pointPauseUntil = Date.now();
        }

        const racketX = player.x + (side === 1 ? 24 : -24);
        const racketY = player.y - 58;
        const dist = Math.hypot(s.x - racketX, s.y - racketY);

        if (dist <= 112 && Date.now() >= bd.pointPauseUntil) {
          const dir = side === 1 ? 1 : -1;
          const aimY =
            typeof payload.aimY === "number" && Number.isFinite(payload.aimY)
              ? Math.max(30, Math.min(BD_FLOOR_Y, payload.aimY))
              : null;
          const forceClear = payload.shotType === "clear";
          const isJumpingSmash =
            !forceClear &&
            ((player.y < BD_FLOOR_Y - 22 && s.y < BD_NET_TOP_Y + 35) ||
              (aimY !== null && aimY > 340 && s.y < BD_NET_TOP_Y - 10));

          if (forceClear) {
            s.vx = dir * 13.8;
            s.vy = -15.2;
          } else if (isJumpingSmash) {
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
      }
    }
  );
}
