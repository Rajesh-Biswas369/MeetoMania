"use client";

import { io, type Socket } from "socket.io-client";

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL?.trim().replace(/\/+$/, "") ||
  "http://localhost:4000";

export function getSocketServerUrl(): string {
  return SOCKET_URL;
}

let socketInstance: Socket | null = null;
let wakePingAttempted = false;

/**
 * Sends a non-blocking wake-up ping to the standalone Render Socket.IO server
 * so Free Web Service instances warm up before entering a room.
 */
export function wakeSocketServer(): void {
  if (typeof window === "undefined" || wakePingAttempted) return;
  wakePingAttempted = true;
  fetch(`${SOCKET_URL}/health`, {
    method: "GET",
    mode: "cors",
    credentials: "include",
  }).catch(() => {
    // Allow future retries if the server was mid-wake
    wakePingAttempted = false;
  });
}

export function getSocket(): Socket {
  if (!socketInstance) {
    wakeSocketServer();
    socketInstance = io(SOCKET_URL, {
      path: "/socket.io",
      transports: ["websocket", "polling"],
      withCredentials: true,
      autoConnect: true,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
    });
  }
  return socketInstance;
}
