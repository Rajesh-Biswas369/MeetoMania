import type { Server, Socket } from "socket.io";
import { connectDB } from "../lib/mongodb";
import { Meeting } from "../models/Meeting";
import { getRoom, type RoomRuntimeState } from "./roomStore";
import type { WhiteboardBackground, WhiteboardStroke } from "../types/socket";

function scheduleWhiteboardPersist(room: RoomRuntimeState): void {
  if (room.whiteboardPersistTimeout) {
    clearTimeout(room.whiteboardPersistTimeout);
  }
  const snapshot = room.whiteboardStrokes.slice(-800);
  room.whiteboardPersistTimeout = setTimeout(async () => {
    try {
      await connectDB();
      await Meeting.updateOne(
        { roomCode: room.roomCode },
        { $set: { whiteboardData: snapshot } }
      );
    } catch (err) {
      console.error("[whiteboard persist]", err);
    }
  }, 1500);
}

function emitHydrate(io: Server, room: RoomRuntimeState): void {
  io.to(`room:${room.roomCode}`).emit("whiteboard:hydrate", {
    pages: room.whiteboardPages,
    strokes: room.whiteboardStrokes,
    background: room.whiteboardBg,
  });
}

export function registerWhiteboardHandlers(io: Server, socket: Socket): void {
  socket.on(
    "whiteboard:stroke",
    (payload: { roomCode: string; stroke: WhiteboardStroke }) => {
      const room = getRoom(payload.roomCode);
      if (!room || !payload.stroke) return;
      const stroke: WhiteboardStroke = {
        ...payload.stroke,
        pageId: payload.stroke.pageId || room.whiteboardPages[0]?.id || "page-1",
      };
      room.whiteboardStrokes.push(stroke);
      room.whiteboardRedoStack = [];
      socket.to(`room:${room.roomCode}`).emit("whiteboard:stroke", stroke);
      scheduleWhiteboardPersist(room);
    }
  );

  socket.on(
    "whiteboard:stroke-update",
    (payload: { roomCode: string; stroke: WhiteboardStroke }) => {
      const room = getRoom(payload.roomCode);
      if (!room || !payload.stroke?.id) return;
      const updated: WhiteboardStroke = {
        ...payload.stroke,
        pageId: payload.stroke.pageId || room.whiteboardPages[0]?.id || "page-1",
      };
      const idx = room.whiteboardStrokes.findIndex((s) => s.id === updated.id);
      if (idx >= 0) {
        room.whiteboardStrokes[idx] = updated;
      } else {
        room.whiteboardStrokes.push(updated);
      }
      socket.to(`room:${room.roomCode}`).emit("whiteboard:stroke-update", updated);
      scheduleWhiteboardPersist(room);
    }
  );

  socket.on(
    "whiteboard:stroke-delete",
    (payload: { roomCode: string; strokeId: string }) => {
      const room = getRoom(payload.roomCode);
      if (!room || !payload.strokeId) return;
      const idx = room.whiteboardStrokes.findIndex((s) => s.id === payload.strokeId);
      if (idx >= 0) {
        const [removed] = room.whiteboardStrokes.splice(idx, 1);
        if (removed) {
          room.whiteboardRedoStack.push(removed);
        }
        socket.to(`room:${room.roomCode}`).emit("whiteboard:stroke-delete", {
          strokeId: payload.strokeId,
        });
        scheduleWhiteboardPersist(room);
      }
    }
  );

  socket.on("whiteboard:undo", (payload: { roomCode: string; pageId?: string }) => {
    const room = getRoom(payload.roomCode);
    if (!room || room.whiteboardStrokes.length === 0) return;

    if (payload.pageId) {
      let idx = -1;
      for (let i = room.whiteboardStrokes.length - 1; i >= 0; i--) {
        const stPage = room.whiteboardStrokes[i].pageId || "page-1";
        if (stPage === payload.pageId) {
          idx = i;
          break;
        }
      }
      if (idx >= 0) {
        const [removed] = room.whiteboardStrokes.splice(idx, 1);
        if (removed) room.whiteboardRedoStack.push(removed);
      }
    } else {
      const popped = room.whiteboardStrokes.pop();
      if (popped) room.whiteboardRedoStack.push(popped);
    }

    emitHydrate(io, room);
    scheduleWhiteboardPersist(room);
  });

  socket.on("whiteboard:redo", (payload: { roomCode: string; pageId?: string }) => {
    const room = getRoom(payload.roomCode);
    if (!room || room.whiteboardRedoStack.length === 0) return;

    if (payload.pageId) {
      let idx = -1;
      for (let i = room.whiteboardRedoStack.length - 1; i >= 0; i--) {
        const stPage = room.whiteboardRedoStack[i].pageId || "page-1";
        if (stPage === payload.pageId) {
          idx = i;
          break;
        }
      }
      if (idx >= 0) {
        const [restored] = room.whiteboardRedoStack.splice(idx, 1);
        if (restored) room.whiteboardStrokes.push(restored);
      }
    } else {
      const restored = room.whiteboardRedoStack.pop();
      if (restored) room.whiteboardStrokes.push(restored);
    }

    emitHydrate(io, room);
    scheduleWhiteboardPersist(room);
  });

  socket.on("whiteboard:clear", (payload: { roomCode: string; pageId?: string }) => {
    const room = getRoom(payload.roomCode);
    if (!room) return;

    if (payload.pageId) {
      room.whiteboardStrokes = room.whiteboardStrokes.filter(
        (s) => (s.pageId || "page-1") !== payload.pageId
      );
      room.whiteboardRedoStack = room.whiteboardRedoStack.filter(
        (s) => (s.pageId || "page-1") !== payload.pageId
      );
    } else {
      room.whiteboardStrokes = [];
      room.whiteboardRedoStack = [];
    }

    emitHydrate(io, room);
    scheduleWhiteboardPersist(room);
  });

  socket.on("whiteboard:page-add", (payload: { roomCode: string }) => {
    const room = getRoom(payload.roomCode);
    if (!room) return;
    if (room.whiteboardPages.length >= 25) return;

    const newPage = {
      id: `page-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      title: `Page ${room.whiteboardPages.length + 1}`,
    };
    room.whiteboardPages.push(newPage);
    emitHydrate(io, room);
  });

  socket.on(
    "whiteboard:page-delete",
    (payload: { roomCode: string; pageId: string }) => {
      const room = getRoom(payload.roomCode);
      if (!room || room.whiteboardPages.length <= 1) return;

      const exists = room.whiteboardPages.some((p) => p.id === payload.pageId);
      if (!exists) return;

      room.whiteboardPages = room.whiteboardPages
        .filter((p) => p.id !== payload.pageId)
        .map((p, idx) => ({ ...p, title: `Page ${idx + 1}` }));

      room.whiteboardStrokes = room.whiteboardStrokes.filter(
        (s) => (s.pageId || "page-1") !== payload.pageId
      );
      room.whiteboardRedoStack = room.whiteboardRedoStack.filter(
        (s) => (s.pageId || "page-1") !== payload.pageId
      );

      emitHydrate(io, room);
      scheduleWhiteboardPersist(room);
    }
  );

  socket.on(
    "whiteboard:bg",
    (payload: { roomCode: string; background: WhiteboardBackground }) => {
      const room = getRoom(payload.roomCode);
      if (!room || !payload.background) return;
      room.whiteboardBg = payload.background;
      io.to(`room:${room.roomCode}`).emit("whiteboard:bg", {
        background: room.whiteboardBg,
      });
    }
  );
}
