import type { Server, Socket } from "socket.io";
import { connectDB } from "../lib/mongodb";
import { Meeting } from "../models/Meeting";
import { cleanupRoomIfEmpty, getOrCreateRoom, getRoom } from "./roomStore";
import type { RoomPeer, StageMode, WhiteboardStroke } from "../types/socket";

export function registerSignalingHandlers(io: Server, socket: Socket): void {
  socket.on(
    "room:join",
    async (payload: {
      roomCode: string;
      user: {
        userId: string;
        mateId: string;
        name: string;
        avatar: string;
        micOn: boolean;
        camOn: boolean;
      };
    }) => {
      try {
        const roomCode = payload.roomCode.trim().toLowerCase();
        if (!roomCode || !payload.user?.mateId) return;

        const room = getOrCreateRoom(roomCode);
        const wasEmpty = room.peers.size === 0;

        let chatHistory: unknown[] = [];
        try {
          await connectDB();
          const meeting = await Meeting.findOne({ roomCode }).lean();
          if (meeting) {
            chatHistory = (meeting.chatHistory ?? []).slice(-100);
            if (wasEmpty) {
              if (Array.isArray(meeting.studyGoals) && meeting.studyGoals.length > 0) {
                room.studyGoals = meeting.studyGoals.map((g) => ({
                  id: g.id,
                  text: g.text,
                  completed: Boolean(g.completed),
                  createdBy: g.createdBy,
                }));
              }
              if (Array.isArray(meeting.whiteboardData) && meeting.whiteboardData.length > 0) {
                const strokes = meeting.whiteboardData as WhiteboardStroke[];
                room.whiteboardStrokes = strokes;
                const seenIds = new Set<string>(["page-1"]);
                const pages = [{ id: "page-1", title: "Page 1" }];
                for (const st of strokes) {
                  if (st.pageId && !seenIds.has(st.pageId)) {
                    seenIds.add(st.pageId);
                    pages.push({
                      id: st.pageId,
                      title: `Page ${pages.length + 1}`,
                    });
                  }
                }
                room.whiteboardPages = pages;
              }
            }
          }
        } catch (dbErr) {
          console.error("[socket room:join] DB hydration skipped:", dbErr);
        }

        const peer: RoomPeer = {
          socketId: socket.id,
          userId: payload.user.userId,
          mateId: payload.user.mateId.toUpperCase(),
          name: payload.user.name,
          avatar: payload.user.avatar || "",
          micOn: Boolean(payload.user.micOn),
          camOn: Boolean(payload.user.camOn),
          screenSharing: false,
          handRaised: false,
        };

        const existingPeers = Array.from(room.peers.values());
        room.peers.set(socket.id, peer);
        socket.data.roomCode = roomCode;
        socket.data.mateId = peer.mateId;
        socket.join(`room:${roomCode}`);

        socket.emit("room:joined", {
          roomCode,
          selfSocketId: socket.id,
          peers: existingPeers,
          stageMode: room.stageMode,
          pomodoro: room.pomodoro,
          genericTimer: room.genericTimer,
          studyGoals: room.studyGoals,
          chatHistory,
          whiteboardPages: room.whiteboardPages,
          whiteboardStrokes: room.whiteboardStrokes,
          whiteboardBg: room.whiteboardBg,
          tableTennis: room.tableTennis,
          badminton: room.badminton,
        });

        socket.to(`room:${roomCode}`).emit("room:peer-joined", { peer });
      } catch (err) {
        console.error("[socket room:join] error:", err);
      }
    }
  );

  socket.on(
    "webrtc:offer",
    (payload: { targetSocketId: string; sdp: RTCSessionDescriptionInit }) => {
      if (!payload?.targetSocketId || !payload?.sdp) return;
      io.to(payload.targetSocketId).emit("webrtc:offer", {
        fromSocketId: socket.id,
        sdp: payload.sdp,
      });
    }
  );

  socket.on(
    "webrtc:answer",
    (payload: { targetSocketId: string; sdp: RTCSessionDescriptionInit }) => {
      if (!payload?.targetSocketId || !payload?.sdp) return;
      io.to(payload.targetSocketId).emit("webrtc:answer", {
        fromSocketId: socket.id,
        sdp: payload.sdp,
      });
    }
  );

  socket.on(
    "webrtc:ice-candidate",
    (payload: { targetSocketId: string; candidate: RTCIceCandidateInit }) => {
      if (!payload?.targetSocketId || !payload?.candidate) return;
      io.to(payload.targetSocketId).emit("webrtc:ice-candidate", {
        fromSocketId: socket.id,
        candidate: payload.candidate,
      });
    }
  );

  socket.on(
    "media:toggle",
    (payload: { roomCode: string; micOn?: boolean; camOn?: boolean }) => {
      const room = getRoom(payload.roomCode);
      const peer = room?.peers.get(socket.id);
      if (!room || !peer) return;
      if (typeof payload.micOn === "boolean") peer.micOn = payload.micOn;
      if (typeof payload.camOn === "boolean") peer.camOn = payload.camOn;
      io.to(`room:${room.roomCode}`).emit("room:peer-updated", { peer });
    }
  );

  socket.on("hand:toggle", (payload: { roomCode: string; handRaised: boolean }) => {
    const room = getRoom(payload.roomCode);
    const peer = room?.peers.get(socket.id);
    if (!room || !peer) return;
    peer.handRaised = Boolean(payload.handRaised);
    io.to(`room:${room.roomCode}`).emit("room:peer-updated", { peer });
  });

  socket.on(
    "screen:toggle",
    (payload: { roomCode: string; screenSharing: boolean }) => {
      const room = getRoom(payload.roomCode);
      const peer = room?.peers.get(socket.id);
      if (!room || !peer) return;
      peer.screenSharing = Boolean(payload.screenSharing);
      io.to(`room:${room.roomCode}`).emit("room:peer-updated", { peer });
    }
  );

  socket.on("stage:set", (payload: { roomCode: string; stageMode: StageMode }) => {
    const room = getRoom(payload.roomCode);
    if (!room) return;
    room.stageMode = payload.stageMode;
    io.to(`room:${room.roomCode}`).emit("room:stage-changed", {
      stageMode: room.stageMode,
    });
  });

  socket.on(
    "chat:send",
    async (payload: { roomCode: string; message: string; isAiShare?: boolean }) => {
      const room = getRoom(payload.roomCode);
      const peer = room?.peers.get(socket.id);
      if (!room || !peer) return;
      const text = (payload.message ?? "").trim();
      if (!text) return;

      const chatMsg = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        senderName: peer.name,
        senderMateId: peer.mateId,
        message: text,
        isAiShare: Boolean(payload.isAiShare),
        timestamp: new Date().toISOString(),
      };

      io.to(`room:${room.roomCode}`).emit("chat:message", chatMsg);

      try {
        await connectDB();
        await Meeting.updateOne(
          { roomCode: room.roomCode },
          {
            $push: {
              chatHistory: {
                $each: [
                  {
                    id: chatMsg.id,
                    senderName: chatMsg.senderName,
                    senderMateId: chatMsg.senderMateId,
                    message: chatMsg.message,
                    isAiShare: chatMsg.isAiShare,
                    timestamp: new Date(chatMsg.timestamp),
                  },
                ],
                $slice: -150,
              },
            },
          }
        );
      } catch (err) {
        console.error("[socket chat:send] DB persist failed:", err);
      }
    }
  );

  const handleLeave = (roomCode?: string) => {
    const targetCode = roomCode || socket.data.roomCode;
    if (!targetCode) return;
    const room = getRoom(targetCode);
    if (!room) return;

    const peer = room.peers.get(socket.id);
    if (peer) {
      room.peers.delete(socket.id);
      socket.leave(`room:${room.roomCode}`);

      let ttChanged = false;
      if (room.tableTennis.player1?.socketId === socket.id) {
        room.tableTennis.player1 = null;
        room.tableTennis.status = "waiting";
        ttChanged = true;
      }
      if (room.tableTennis.player2?.socketId === socket.id) {
        room.tableTennis.player2 = null;
        room.tableTennis.status = "waiting";
        ttChanged = true;
      }
      if (ttChanged) {
        io.to(`room:${room.roomCode}`).emit("game:tt-state", room.tableTennis);
      }

      let bdChanged = false;
      if (room.badminton.player1?.socketId === socket.id) {
        room.badminton.player1 = null;
        room.badminton.status = "waiting";
        bdChanged = true;
      }
      if (room.badminton.player2?.socketId === socket.id) {
        room.badminton.player2 = null;
        room.badminton.status = "waiting";
        bdChanged = true;
      }
      if (bdChanged) {
        io.to(`room:${room.roomCode}`).emit("game:bd-state", room.badminton);
      }

      socket.to(`room:${room.roomCode}`).emit("room:peer-left", {
        socketId: socket.id,
        mateId: peer.mateId,
      });
    }

    socket.data.roomCode = undefined;
    cleanupRoomIfEmpty(targetCode);
  };

  socket.on("room:leave", (payload?: { roomCode?: string }) => {
    handleLeave(payload?.roomCode);
  });

  socket.on("disconnect", () => {
    handleLeave();
  });
}
