import type { BadmintonState, TableTennisState } from "@/types/socket";

export function createInitialTableTennis(): TableTennisState {
  return {
    status: "waiting",
    player1: null,
    player2: null,
    p1Y: 250,
    p2Y: 250,
    p1VY: 0,
    p2VY: 0,
    ballX: 400,
    ballY: 250,
    ballVX: 5.5,
    ballVY: 2.2,
    ballSpin: 0,
    score1: 0,
    score2: 0,
    targetScore: 7,
    winner: null,
    servePauseUntil: 0,
    p1SwingUntil: 0,
    p2SwingUntil: 0,
  };
}

export function createInitialBadminton(): BadmintonState {
  return {
    status: "waiting",
    player1: null,
    player2: null,
    p1: { x: 200, y: 440, vx: 0, vy: 0, swinging: false, swingTimer: 0 },
    p2: { x: 700, y: 440, vx: 0, vy: 0, swinging: false, swingTimer: 0 },
    shuttle: { x: 220, y: 330, vx: 0, vy: 0, lastHitBy: null },
    score1: 0,
    score2: 0,
    targetScore: 11,
    server: 1,
    winner: null,
    pointPauseUntil: 0,
  };
}
