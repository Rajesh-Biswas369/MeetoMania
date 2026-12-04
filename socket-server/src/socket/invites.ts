import type { Server, Socket } from "socket.io";
import { normalizeMateId } from "../lib/mateId";

export function registerInviteHandlers(_io: Server, socket: Socket): void {
  socket.on("user:register", (payload: { mateId?: string }) => {
    if (!payload?.mateId) return;
    const mateId = normalizeMateId(payload.mateId);
    if (!mateId) return;
    socket.data.mateId = mateId;
    socket.join(`user:${mateId}`);
  });
}
