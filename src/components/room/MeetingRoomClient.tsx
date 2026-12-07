"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { getSocket } from "@/lib/socketClient";
import { playPhaseChime } from "@/lib/audioChime";
import { useToast } from "@/components/ToastContext";
import { BrandWordmark } from "@/components/BrandWordmark";
import { PreJoinLobby, type PreJoinResult } from "@/components/meeting/PreJoinLobby";
import { VideoGrid, VideoTile, type GridParticipant } from "@/components/meeting/VideoGrid";
import { ControlsDock } from "@/components/meeting/ControlsDock";
import { InviteByIdModal } from "@/components/meeting/InviteByIdModal";
import { ChatPanel } from "@/components/meeting/ChatPanel";
import { ParticipantsPanel } from "@/components/meeting/ParticipantsPanel";
import { PomodoroTimer } from "@/components/tools/PomodoroTimer";
import { StageTimerCast } from "@/components/tools/StageTimerCast";
import { CollaborativeWhiteboard } from "@/components/tools/CollaborativeWhiteboard";
import { MeetMasterDrawer } from "@/components/ai/MeetMasterDrawer";
import {
  acquireAudioTrackWithFallback,
  acquireVideoTrackWithFallback,
  loadSavedDevicePrefs,
  playSpeakerTestChime,
  PREF_CAM_KEY,
  PREF_MIC_KEY,
  PREF_SPEAKER_KEY,
  saveDevicePref,
  useMediaDevices,
  useMicLevel,
} from "@/hooks/useMediaDevices";
import type {
  ChatMessagePayload,
  GenericTimerState,
  PomodoroPhase,
  PomodoroState,
  RoomPeer,
  StageMode,
  StudyGoalItem,
  WhiteboardBackground,
  WhiteboardLiveUpdate,
  WhiteboardPage,
  WhiteboardPermissionsPayload,
  WhiteboardStroke,
  WhiteboardWriteRequest,
} from "@/types/socket";
import { Eye, EyeOff, Maximize2, Minimize2, MonitorUp } from "lucide-react";

interface MeetingRoomClientProps {
  roomCode: string;
  initialTitle: string;
  initialSubject?: string;
  initialHostMateId?: string;
}

function getIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];
  const turnUrl = process.env.NEXT_PUBLIC_TURN_URL;
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: process.env.NEXT_PUBLIC_TURN_USERNAME || undefined,
      credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL || undefined,
    });
  }
  return servers;
}

function ScreenStageViewer({
  stream,
  sharerName,
  isFullLocal,
  onToggleFullLocal,
  onHideLocal,
}: {
  stream: MediaStream | null;
  sharerName: string;
  isFullLocal: boolean;
  onToggleFullLocal: () => void;
  onHideLocal: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="w-full h-full flex flex-col bg-[#0E0E11] rounded-xl overflow-hidden border border-[#EF233C]/35">
      <div className="px-4 py-2 border-b border-white/[0.06] bg-[#141418] flex items-center justify-between gap-2 text-xs font-medium text-[#F5F5F7]">
        <div className="flex items-center gap-2">
          <MonitorUp className="w-4 h-4 text-[#EF233C]" />
          <span>{sharerName} is presenting</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleFullLocal}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0E0E11] border border-white/[0.08] hover:border-white/[0.2] font-mono text-[10px] text-[#F5F5F7]"
            title="Toggle local full-stage view (only for you)"
          >
            {isFullLocal ? (
              <>
                <Minimize2 className="w-3 h-3 text-[#FACC15]" />
                <span>Restore Sidebars</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3 h-3" />
                <span>Enlarge</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onHideLocal}
            className="p-1 rounded-lg bg-[#0E0E11] border border-white/[0.08] text-[#9E9EA9] hover:text-[#FACC15]"
            title="Minimize screen share locally"
            aria-label="Hide screen share locally"
          >
            <EyeOff className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div className="flex-1 min-h-0 bg-black flex items-center justify-center p-2">
        {stream ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="max-w-full max-h-full object-contain rounded-lg"
          />
        ) : (
          <p className="font-mono text-xs text-[#9E9EA9]">Connecting shared stream...</p>
        )}
      </div>
    </div>
  );
}

export function MeetingRoomClient({
  roomCode,
  initialTitle,
  initialSubject,
  initialHostMateId = "",
}: MeetingRoomClientProps) {
  const { data: session } = useSession();
  const router = useRouter();
  const { addToast } = useToast();

  const [joined, setJoined] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [handRaised, setHandRaised] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);

  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const initialMicRef = useRef(true);
  const initialCamRef = useRef(true);
  const [localDisplayStream, setLocalDisplayStream] = useState<MediaStream | null>(null);
  const [localScreenStream, setLocalScreenStream] = useState<MediaStream | null>(null);

  const initialPrefs = useRef(loadSavedDevicePrefs());
  const [selectedMicId, setSelectedMicId] = useState(initialPrefs.current.micId);
  const [selectedCamId, setSelectedCamId] = useState(initialPrefs.current.camId);
  const [selectedSpeakerId, setSelectedSpeakerId] = useState(
    initialPrefs.current.speakerId
  );

  const {
    microphones,
    speakers,
    cameras,
    refreshing: devicesRefreshing,
    sinkSupported,
    refreshDevices,
  } = useMediaDevices();
  const micLevel = useMicLevel(localDisplayStream, joined && micOn);

  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

  const [peers, setPeers] = useState<RoomPeer[]>([]);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [stageMode, setStageMode] = useState<StageMode>("none");
  const [localWbOpen, setLocalWbOpen] = useState(false);

  const [chatMessages, setChatMessages] = useState<ChatMessagePayload[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [participantsOpen, setParticipantsOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [pendingBoardSnapshot, setPendingBoardSnapshot] = useState<string | null>(null);

  // Purely local view preferences (never emitted over Socket.IO)
  const [enlargedSocketId, setEnlargedSocketId] = useState<string | null>(null);
  const [hiddenSocketIds, setHiddenSocketIds] = useState<Set<string>>(() => new Set());
  const [allTilesHidden, setAllTilesHidden] = useState(false);
  const [screenHiddenLocally, setScreenHiddenLocally] = useState(false);
  const [sideOverrides, setSideOverrides] = useState<Record<string, "left" | "right">>({});
  const [tileOrder, setTileOrder] = useState<string[]>([]);
  const [draggingSocketId, setDraggingSocketId] = useState<string | null>(null);

  const [pomodoro, setPomodoro] = useState<PomodoroState>({
    phase: "work",
    workMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    isRunning: false,
    endTimestamp: null,
    remainingMs: 25 * 60 * 1000,
    completedCycles: 0,
  });

  const [genericTimer, setGenericTimer] = useState<GenericTimerState>({
    mode: "countdown",
    isRunning: false,
    durationMs: 10 * 60 * 1000,
    endTimestamp: null,
    remainingMs: 10 * 60 * 1000,
    startTimestamp: null,
    elapsedMs: 0,
  });

  const [studyGoals, setStudyGoals] = useState<StudyGoalItem[]>([]);
  const [wbPages, setWbPages] = useState<WhiteboardPage[]>([
    { id: "page-1", title: "Page 1" },
  ]);
  const [wbActivePageId, setWbActivePageId] = useState("page-1");
  const [wbStrokes, setWbStrokes] = useState<WhiteboardStroke[]>([]);
  const [wbLiveStrokes, setWbLiveStrokes] = useState<Record<string, WhiteboardStroke>>({});
  const [wbBg, setWbBg] = useState<WhiteboardBackground>("chalkboard");
  const [hostMateId, setHostMateId] = useState(initialHostMateId.toUpperCase());
  const [wbWriters, setWbWriters] = useState<string[]>([]);
  const [wbRequests, setWbRequests] = useState<WhiteboardWriteRequest[]>([]);
  const prevWbWritersRef = useRef<string[]>([]);
  const prevWbRequestsRef = useRef<WhiteboardWriteRequest[]>([]);

  const userName = session?.user?.name || "Student";
  const userMateId = session?.user?.mateId || "MEET00";
  const userAvatar = session?.user?.avatar || "";
  const userId = session?.user?.id || "";

  const normalizedSelfMateId = userMateId.toUpperCase();
  const isRoomHost = Boolean(
    normalizedSelfMateId && hostMateId && normalizedSelfMateId === hostMateId.toUpperCase()
  );
  const canWriteWb = isRoomHost || wbWriters.includes(normalizedSelfMateId);
  const hasPendingWbRequest = wbRequests.some(
    (r) => r.mateId.toUpperCase() === normalizedSelfMateId
  );

  const createPeerConnection = useCallback((targetSocketId: string) => {
    const existing = pcsRef.current.get(targetSocketId);
    if (existing) return existing;

    const socket = getSocket();
    const pc = new RTCPeerConnection({ iceServers: getIceServers() });

    const baseStream = localStreamRef.current;
    const activeScreenVideo = screenStreamRef.current?.getVideoTracks()[0];

    if (baseStream) {
      baseStream.getAudioTracks().forEach((track) => {
        pc.addTrack(track, baseStream);
      });
      const camTrack = baseStream.getVideoTracks()[0];
      if (activeScreenVideo && screenStreamRef.current) {
        pc.addTrack(activeScreenVideo, screenStreamRef.current);
      } else if (camTrack) {
        pc.addTrack(camTrack, baseStream);
      }
    } else if (activeScreenVideo && screenStreamRef.current) {
      pc.addTrack(activeScreenVideo, screenStreamRef.current);
    }

    pc.ontrack = (event) => {
      const [stream] = event.streams;
      if (!stream) return;
      setRemoteStreams((prev) => ({
        ...prev,
        [targetSocketId]: stream,
      }));
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit("webrtc:ice-candidate", {
          targetSocketId,
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        pcsRef.current.delete(targetSocketId);
      }
    };

    pcsRef.current.set(targetSocketId, pc);
    return pc;
  }, []);

  const closePeerConnection = useCallback((socketId: string) => {
    const pc = pcsRef.current.get(socketId);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.close();
      pcsRef.current.delete(socketId);
    }
    pendingIceRef.current.delete(socketId);
    setRemoteStreams((prev) => {
      const next = { ...prev };
      delete next[socketId];
      return next;
    });
  }, []);

  const stopAllMedia = useCallback(() => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    pcsRef.current.forEach((pc) => pc.close());
    pcsRef.current.clear();
    pendingIceRef.current.clear();
  }, []);

  useEffect(() => {
    if (!joined || !userId || !userMateId) return;

    const socket = getSocket();

    fetch(`/api/meetings/${roomCode}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addParticipant: true }),
    }).catch(() => { });

    const joinPayload = {
      roomCode,
      user: {
        userId,
        mateId: userMateId,
        name: userName,
        avatar: userAvatar,
        micOn: initialMicRef.current,
        camOn: initialCamRef.current,
      },
    };

    if (socket.connected) {
      socket.emit("room:join", joinPayload);
    }
    const onConnect = () => {
      socket.emit("user:register", { mateId: userMateId });
      socket.emit("room:join", joinPayload);
    };

    const onRoomJoined = (data: {
      hostMateId?: string;
      whiteboardWriters?: string[];
      whiteboardRequests?: WhiteboardWriteRequest[];
      peers: RoomPeer[];
      stageMode: StageMode;
      pomodoro: PomodoroState;
      genericTimer: GenericTimerState;
      studyGoals: StudyGoalItem[];
      chatHistory: ChatMessagePayload[];
      whiteboardPages?: WhiteboardPage[];
      whiteboardActivePageId?: string;
      whiteboardStrokes: WhiteboardStroke[];
      whiteboardBg: WhiteboardBackground;
    }) => {
      if (data.hostMateId) {
        setHostMateId(data.hostMateId.toUpperCase());
      }
      const nextWriters = (data.whiteboardWriters ?? []).map((id) => id.toUpperCase());
      const nextRequests = data.whiteboardRequests ?? [];
      prevWbWritersRef.current = nextWriters;
      prevWbRequestsRef.current = nextRequests;
      setWbWriters(nextWriters);
      setWbRequests(nextRequests);
      setWbLiveStrokes({});
      setPeers(data.peers);
      setStageMode(data.stageMode);
      setPomodoro(data.pomodoro);
      setGenericTimer(data.genericTimer);
      setStudyGoals(data.studyGoals ?? []);
      setChatMessages(
        (data.chatHistory ?? []).map((c, idx) => ({
          ...c,
          id: c.id || `hist-${idx}`,
          timestamp: c.timestamp || new Date().toISOString(),
        }))
      );
      setWbPages(
        data.whiteboardPages && data.whiteboardPages.length > 0
          ? data.whiteboardPages
          : [{ id: "page-1", title: "Page 1" }]
      );
      setWbActivePageId(
        data.whiteboardActivePageId ||
          data.whiteboardPages?.[0]?.id ||
          "page-1"
      );
      setWbStrokes(data.whiteboardStrokes ?? []);
      setWbBg(data.whiteboardBg ?? "chalkboard");
    };

    const onPeerJoined = async ({ peer }: { peer: RoomPeer }) => {
      setPeers((prev) =>
        prev.some((p) => p.socketId === peer.socketId) ? prev : [...prev, peer]
      );
      try {
        const pc = createPeerConnection(peer.socketId);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit("webrtc:offer", {
          targetSocketId: peer.socketId,
          sdp: pc.localDescription,
        });
      } catch (err) {
        console.error("[WebRTC offer]", err);
      }
    };

    const onPeerUpdated = ({ peer }: { peer: RoomPeer }) => {
      setPeers((prev) =>
        prev.map((p) => (p.socketId === peer.socketId ? peer : p))
      );
    };

    const onPeerLeft = ({ socketId }: { socketId: string; mateId: string }) => {
      setPeers((prev) => prev.filter((p) => p.socketId !== socketId));
      setEnlargedSocketId((prev) => (prev === socketId ? null : prev));
      setHiddenSocketIds((prev) => {
        if (!prev.has(socketId)) return prev;
        const next = new Set(prev);
        next.delete(socketId);
        return next;
      });
      closePeerConnection(socketId);
    };

    const onOffer = async ({
      fromSocketId,
      sdp,
    }: {
      fromSocketId: string;
      sdp: RTCSessionDescriptionInit;
    }) => {
      try {
        const pc = createPeerConnection(fromSocketId);
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        const queued = pendingIceRef.current.get(fromSocketId) ?? [];
        for (const cand of queued) {
          await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => { });
        }
        pendingIceRef.current.delete(fromSocketId);

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit("webrtc:answer", {
          targetSocketId: fromSocketId,
          sdp: pc.localDescription,
        });
      } catch (err) {
        console.error("[WebRTC answer]", err);
      }
    };

    const onAnswer = async ({
      fromSocketId,
      sdp,
    }: {
      fromSocketId: string;
      sdp: RTCSessionDescriptionInit;
    }) => {
      try {
        const pc = pcsRef.current.get(fromSocketId);
        if (!pc) return;
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        const queued = pendingIceRef.current.get(fromSocketId) ?? [];
        for (const cand of queued) {
          await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => { });
        }
        pendingIceRef.current.delete(fromSocketId);
      } catch (err) {
        console.error("[WebRTC setAnswer]", err);
      }
    };

    const onIceCandidate = async ({
      fromSocketId,
      candidate,
    }: {
      fromSocketId: string;
      candidate: RTCIceCandidateInit;
    }) => {
      const pc = pcsRef.current.get(fromSocketId);
      if (!pc || !pc.remoteDescription) {
        const list = pendingIceRef.current.get(fromSocketId) ?? [];
        list.push(candidate);
        pendingIceRef.current.set(fromSocketId, list);
        return;
      }
      await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => { });
    };

    const onStageChanged = (data: { stageMode: StageMode }) => {
      setStageMode(data.stageMode);
      setLocalWbOpen(false);
    };

    const onChatMessage = (msg: ChatMessagePayload) => {
      setChatMessages((prev) => [...prev, msg]);
    };

    const onPomodoroState = (state: PomodoroState) => setPomodoro(state);
    const onPomodoroPhaseChanged = (data: {
      previousPhase: PomodoroPhase;
      newPhase: PomodoroPhase;
    }) => {
      const isBreak = data.newPhase !== "work";
      playPhaseChime(isBreak);
      addToast({
        type: "info",
        title: isBreak ? "Break Mode Started" : "Focus Mode Started",
        description: isBreak
          ? "Break timer started automatically."
          : "Focus timer started automatically.",
      });
    };

    const onGenericTimerState = (state: GenericTimerState) => setGenericTimer(state);
    const onGenericTimerCompleted = () => {
      playPhaseChime(true);
      addToast({ type: "success", title: "Study Timer Finished" });
    };

    const onGoalsUpdated = (goals: StudyGoalItem[]) => setStudyGoals(goals);

    const onWbStrokeLive = (live: WhiteboardLiveUpdate) => {
      setWbLiveStrokes((prev) => {
        if (live.action === "end") {
          if (!prev[live.strokeId]) return prev;
          const next = { ...prev };
          delete next[live.strokeId];
          return next;
        }
        if (live.action === "start") {
          return {
            ...prev,
            [live.strokeId]: {
              id: live.strokeId,
              pageId: live.pageId,
              tool: live.tool ?? "pen",
              color: live.color ?? "#F5F5F7",
              width: live.width ?? 4,
              points: live.points ?? [],
              start: live.start,
              end: live.end,
              authorMateId: live.authorMateId,
            },
          };
        }
        const existing = prev[live.strokeId];
        if (!existing) {
          return {
            ...prev,
            [live.strokeId]: {
              id: live.strokeId,
              pageId: live.pageId,
              tool: live.tool ?? "pen",
              color: live.color ?? "#F5F5F7",
              width: live.width ?? 4,
              points: live.points ?? [],
              start: live.start,
              end: live.end,
              authorMateId: live.authorMateId,
            },
          };
        }
        if (live.action === "append" && live.points && live.points.length > 0) {
          return {
            ...prev,
            [live.strokeId]: {
              ...existing,
              points: [...(existing.points ?? []), ...live.points],
            },
          };
        }
        if (live.action === "shape") {
          return {
            ...prev,
            [live.strokeId]: {
              ...existing,
              end: live.end ?? existing.end,
            },
          };
        }
        return prev;
      });
    };
    const onWbStroke = (stroke: WhiteboardStroke) => {
      setWbLiveStrokes((prev) => {
        if (!prev[stroke.id]) return prev;
        const next = { ...prev };
        delete next[stroke.id];
        return next;
      });
      setWbStrokes((prev) => [...prev, stroke]);
    };
    const onWbStrokeUpdate = (stroke: WhiteboardStroke) => {
      setWbStrokes((prev) => {
        const exists = prev.some((s) => s.id === stroke.id);
        return exists
          ? prev.map((s) => (s.id === stroke.id ? stroke : s))
          : [...prev, stroke];
      });
    };
    const onWbStrokeDelete = (data: { strokeId: string }) => {
      setWbLiveStrokes((prev) => {
        if (!prev[data.strokeId]) return prev;
        const next = { ...prev };
        delete next[data.strokeId];
        return next;
      });
      setWbStrokes((prev) => prev.filter((s) => s.id !== data.strokeId));
    };
    const onWbHydrate = (data: {
      pages?: WhiteboardPage[];
      activePageId?: string;
      strokes: WhiteboardStroke[];
      background: WhiteboardBackground;
    }) => {
      if (data.pages && data.pages.length > 0) {
        setWbPages(data.pages);
      }
      if (data.activePageId) {
        setWbActivePageId(data.activePageId);
      }
      setWbLiveStrokes({});
      setWbStrokes(data.strokes);
      setWbBg(data.background);
    };
    const onWbPageFocus = (data: { pageId: string }) => {
      if (data.pageId) {
        setWbActivePageId(data.pageId);
      }
    };
    const onWbBg = (data: { background: WhiteboardBackground }) => {
      setWbBg(data.background);
    };
    const onWbPermissions = (data: WhiteboardPermissionsPayload) => {
      const nextHost = (data.hostMateId || "").toUpperCase();
      if (nextHost) setHostMateId(nextHost);

      const nextWriters = (data.writers ?? []).map((id) => id.toUpperCase());
      const nextRequests = data.requests ?? [];
      const selfId = userMateId.toUpperCase();
      const amHost = Boolean(selfId && nextHost && selfId === nextHost);

      if (amHost) {
        const prevIds = new Set(prevWbRequestsRef.current.map((r) => r.mateId.toUpperCase()));
        for (const req of nextRequests) {
          if (!prevIds.has(req.mateId.toUpperCase())) {
            addToast({
              type: "info",
              title: `${req.name} requested Board write access`,
              description: "Open Whiteboard controls to approve or deny.",
            });
          }
        }
      } else {
        const wasWriter = prevWbWritersRef.current.includes(selfId);
        const isNowWriter = nextWriters.includes(selfId);
        if (!wasWriter && isNowWriter) {
          addToast({
            type: "success",
            title: "Whiteboard Write Access Approved",
            description: "You can now draw, type, and annotate on the board.",
          });
        } else if (wasWriter && !isNowWriter) {
          addToast({
            type: "info",
            title: "Whiteboard Write Access Revoked",
            description: "Board returned to view-only mode by the host.",
          });
        }
      }

      prevWbWritersRef.current = nextWriters;
      prevWbRequestsRef.current = nextRequests;
      setWbWriters(nextWriters);
      setWbRequests(nextRequests);
    };

    socket.on("connect", onConnect);
    socket.on("room:joined", onRoomJoined);
    socket.on("room:peer-joined", onPeerJoined);
    socket.on("room:peer-updated", onPeerUpdated);
    socket.on("room:peer-left", onPeerLeft);
    socket.on("webrtc:offer", onOffer);
    socket.on("webrtc:answer", onAnswer);
    socket.on("webrtc:ice-candidate", onIceCandidate);
    socket.on("room:stage-changed", onStageChanged);
    socket.on("chat:message", onChatMessage);
    socket.on("pomodoro:state", onPomodoroState);
    socket.on("pomodoro:phase-changed", onPomodoroPhaseChanged);
    socket.on("generic-timer:state", onGenericTimerState);
    socket.on("generic-timer:completed", onGenericTimerCompleted);
    socket.on("goals:updated", onGoalsUpdated);
    socket.on("whiteboard:stroke-live", onWbStrokeLive);
    socket.on("whiteboard:stroke", onWbStroke);
    socket.on("whiteboard:stroke-update", onWbStrokeUpdate);
    socket.on("whiteboard:stroke-delete", onWbStrokeDelete);
    socket.on("whiteboard:hydrate", onWbHydrate);
    socket.on("whiteboard:page-focus", onWbPageFocus);
    socket.on("whiteboard:bg", onWbBg);
    socket.on("whiteboard:permissions", onWbPermissions);

    return () => {
      socket.emit("room:leave", { roomCode });
      socket.off("connect", onConnect);
      socket.off("room:joined", onRoomJoined);
      socket.off("room:peer-joined", onPeerJoined);
      socket.off("room:peer-updated", onPeerUpdated);
      socket.off("room:peer-left", onPeerLeft);
      socket.off("webrtc:offer", onOffer);
      socket.off("webrtc:answer", onAnswer);
      socket.off("webrtc:ice-candidate", onIceCandidate);
      socket.off("room:stage-changed", onStageChanged);
      socket.off("chat:message", onChatMessage);
      socket.off("pomodoro:state", onPomodoroState);
      socket.off("pomodoro:phase-changed", onPomodoroPhaseChanged);
      socket.off("generic-timer:state", onGenericTimerState);
      socket.off("generic-timer:completed", onGenericTimerCompleted);
      socket.off("goals:updated", onGoalsUpdated);
      socket.off("whiteboard:stroke-live", onWbStrokeLive);
      socket.off("whiteboard:stroke", onWbStroke);
      socket.off("whiteboard:stroke-update", onWbStrokeUpdate);
      socket.off("whiteboard:stroke-delete", onWbStrokeDelete);
      socket.off("whiteboard:hydrate", onWbHydrate);
      socket.off("whiteboard:page-focus", onWbPageFocus);
      socket.off("whiteboard:bg", onWbBg);
      socket.off("whiteboard:permissions", onWbPermissions);
      stopAllMedia();
    };
  }, [
    joined,
    roomCode,
    userId,
    userMateId,
    userName,
    userAvatar,
    createPeerConnection,
    closePeerConnection,
    stopAllMedia,
    addToast,
  ]);

  const handleJoinFromLobby = (result: PreJoinResult) => {
    localStreamRef.current = result.stream;
    initialMicRef.current = result.micOn;
    initialCamRef.current = result.camOn;
    setSelectedMicId(result.audioDeviceId);
    setSelectedCamId(result.videoDeviceId);
    setSelectedSpeakerId(result.speakerDeviceId);
    setLocalDisplayStream(result.stream);
    setMicOn(result.micOn);
    setCamOn(result.camOn);
    setJoined(true);
    void refreshDevices();
  };

  const replaceAudioTrackForPeers = useCallback(
    async (newTrack: MediaStreamTrack | null, targetStream: MediaStream) => {
      const socket = getSocket();
      for (const [peerSocketId, pc] of pcsRef.current.entries()) {
        const audioSender = pc.getSenders().find((s) => s.track?.kind === "audio");
        if (audioSender) {
          await audioSender.replaceTrack(newTrack).catch(() => { });
        } else if (newTrack) {
          pc.addTrack(newTrack, targetStream);
          const offer = await pc.createOffer().catch(() => null);
          if (offer) {
            await pc.setLocalDescription(offer);
            socket.emit("webrtc:offer", {
              targetSocketId: peerSocketId,
              sdp: pc.localDescription,
            });
          }
        }
      }
    },
    []
  );

  const handleSwitchMic = useCallback(
    async (newMicId: string) => {
      // Stop existing audio tracks FIRST to release Windows Bluetooth Hands-Free lock
      const prevStream = localStreamRef.current;
      prevStream?.getAudioTracks().forEach((t) => {
        t.stop();
        prevStream.removeTrack(t);
      });

      const res = await acquireAudioTrackWithFallback(newMicId || undefined);
      await refreshDevices();

      if (res.fallbackReason) {
        addToast({
          type: "info",
          title: "Microphone fallback active",
          description: res.fallbackReason,
        });
      }

      if (!res.track) {
        setSelectedMicId("");
        return;
      }

      res.track.enabled = micOn;
      const existingVideoTracks = prevStream?.getVideoTracks() ?? [];
      const updatedStream = new MediaStream([res.track, ...existingVideoTracks]);
      localStreamRef.current = updatedStream;
      setLocalDisplayStream(updatedStream);

      const finalId = newMicId || res.usedDeviceId;
      setSelectedMicId(finalId);
      saveDevicePref(PREF_MIC_KEY, finalId);

      await replaceAudioTrackForPeers(res.track, updatedStream);
      if (!micOn) {
        setMicOn(true);
        res.track.enabled = true;
        getSocket().emit("media:toggle", { roomCode, micOn: true });
      }
    },
    [micOn, roomCode, addToast, refreshDevices, replaceAudioTrackForPeers]
  );

  const handleSwitchCam = useCallback(
    async (newCamId: string) => {
      const prevStream = localStreamRef.current;
      prevStream?.getVideoTracks().forEach((t) => {
        t.stop();
        prevStream.removeTrack(t);
      });

      const res = await acquireVideoTrackWithFallback(newCamId || undefined);
      await refreshDevices();
      if (!res.track) {
        addToast({ type: "error", title: "Could not switch camera" });
        return;
      }

      res.track.enabled = camOn;
      const existingAudioTracks = prevStream?.getAudioTracks() ?? [];
      const updatedStream = new MediaStream([...existingAudioTracks, res.track]);
      localStreamRef.current = updatedStream;
      setLocalDisplayStream(updatedStream);

      const finalId = newCamId || res.usedDeviceId;
      setSelectedCamId(finalId);
      saveDevicePref(PREF_CAM_KEY, finalId);

      if (!screenSharing) {
        const socket = getSocket();
        for (const [peerSocketId, pc] of pcsRef.current.entries()) {
          const videoSender = pc.getSenders().find((s) => s.track?.kind === "video");
          if (videoSender) {
            await videoSender.replaceTrack(res.track).catch(() => { });
          } else {
            pc.addTrack(res.track, updatedStream);
            const offer = await pc.createOffer().catch(() => null);
            if (offer) {
              await pc.setLocalDescription(offer);
              socket.emit("webrtc:offer", {
                targetSocketId: peerSocketId,
                sdp: pc.localDescription,
              });
            }
          }
        }
      }
    },
    [camOn, screenSharing, addToast, refreshDevices]
  );

  const handleSwitchSpeaker = useCallback((newSpeakerId: string) => {
    setSelectedSpeakerId(newSpeakerId);
    saveDevicePref(PREF_SPEAKER_KEY, newSpeakerId);
  }, []);

  const replaceVideoTrackForPeers = useCallback(
    async (newTrack: MediaStreamTrack | null, targetStream?: MediaStream | null) => {
      const socket = getSocket();
      const streamForAdd = targetStream || screenStreamRef.current || localStreamRef.current;
      for (const [peerSocketId, pc] of pcsRef.current.entries()) {
        const videoSender = pc.getSenders().find((s) => s.track?.kind === "video");
        if (videoSender) {
          await videoSender.replaceTrack(newTrack).catch(() => {});
        } else if (newTrack && streamForAdd) {
          pc.addTrack(newTrack, streamForAdd);
          const offer = await pc.createOffer().catch(() => null);
          if (offer) {
            await pc.setLocalDescription(offer);
            socket.emit("webrtc:offer", {
              targetSocketId: peerSocketId,
              sdp: pc.localDescription,
            });
          }
        }
      }
    },
    []
  );

  const handleToggleMic = useCallback(async () => {
    const stream = localStreamRef.current;
    const audioTracks = stream?.getAudioTracks() ?? [];
    if (audioTracks.length === 0) {
      const res = await acquireAudioTrackWithFallback(selectedMicId || undefined);
      await refreshDevices();
      if (!res.track) {
        addToast({
          type: "error",
          title: "Microphone permission required",
          description:
            res.fallbackReason || "Allow microphone access in your browser settings.",
        });
        return;
      }
      if (res.fallbackReason) {
        addToast({
          type: "info",
          title: "Microphone connected",
          description: res.fallbackReason,
        });
      }
      res.track.enabled = true;
      const updatedStream = new MediaStream([
        res.track,
        ...(stream?.getVideoTracks() ?? []),
      ]);
      localStreamRef.current = updatedStream;
      setLocalDisplayStream(updatedStream);
      if (res.usedDeviceId && !selectedMicId) {
        setSelectedMicId(res.usedDeviceId);
        saveDevicePref(PREF_MIC_KEY, res.usedDeviceId);
      }
      setMicOn(true);
      await replaceAudioTrackForPeers(res.track, updatedStream);
      getSocket().emit("media:toggle", { roomCode, micOn: true });
      return;
    }

    const next = !micOn;
    audioTracks.forEach((t) => {
      t.enabled = next;
    });
    setMicOn(next);
    getSocket().emit("media:toggle", { roomCode, micOn: next });
  }, [
    micOn,
    roomCode,
    selectedMicId,
    addToast,
    refreshDevices,
    replaceAudioTrackForPeers,
  ]);

  const handleToggleCam = useCallback(async () => {
    const stream = localStreamRef.current;
    const videoTracks = stream?.getVideoTracks() ?? [];
    if (videoTracks.length === 0) {
      const res = await acquireVideoTrackWithFallback(selectedCamId || undefined);
      await refreshDevices();
      if (!res.track) {
        addToast({
          type: "error",
          title: "Camera permission required",
          description: "Allow camera access in your browser settings and try again.",
        });
        return;
      }
      res.track.enabled = true;
      const updatedStream = new MediaStream([
        ...(stream?.getAudioTracks() ?? []),
        res.track,
      ]);
      localStreamRef.current = updatedStream;
      setLocalDisplayStream(updatedStream);
      if (res.usedDeviceId && !selectedCamId) {
        setSelectedCamId(res.usedDeviceId);
        saveDevicePref(PREF_CAM_KEY, res.usedDeviceId);
      }
      setCamOn(true);
      if (!screenSharing) {
        await replaceVideoTrackForPeers(res.track, updatedStream);
      }
      getSocket().emit("media:toggle", { roomCode, camOn: true });
      return;
    }

    const next = !camOn;
    videoTracks.forEach((t) => {
      t.enabled = next;
    });
    setCamOn(next);
    getSocket().emit("media:toggle", { roomCode, camOn: next });
  }, [
    camOn,
    roomCode,
    selectedCamId,
    screenSharing,
    addToast,
    refreshDevices,
    replaceVideoTrackForPeers,
  ]);

  const handleToggleHand = () => {
    const next = !handRaised;
    setHandRaised(next);
    getSocket().emit("hand:toggle", { roomCode, handRaised: next });
  };

  const stopScreenShare = useCallback(async () => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    setLocalScreenStream(null);
    setScreenSharing(false);
    const camTrack = localStreamRef.current?.getVideoTracks()[0] ?? null;
    await replaceVideoTrackForPeers(camTrack);
    getSocket().emit("screen:toggle", { roomCode, screenSharing: false });
  }, [roomCode, replaceVideoTrackForPeers]);

  const handleToggleScreen = useCallback(async () => {
    if (screenSharing) {
      await stopScreenShare();
      return;
    }

    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      const screenTrack = screenStream.getVideoTracks()[0];
      if (!screenTrack) return;

      screenStreamRef.current = screenStream;
      setLocalScreenStream(screenStream);
      setScreenSharing(true);

      await replaceVideoTrackForPeers(screenTrack);
      getSocket().emit("screen:toggle", { roomCode, screenSharing: true });

      screenTrack.onended = () => {
        void stopScreenShare();
      };
    } catch {
      addToast({ type: "info", title: "Screen sharing cancelled" });
    }
  }, [screenSharing, stopScreenShare, roomCode, addToast, replaceVideoTrackForPeers]);

  const handleSetStage = useCallback(
    (mode: StageMode) => {
      setLocalWbOpen(false);
      setStageMode(mode);
      getSocket().emit("stage:set", { roomCode, stageMode: mode });
    },
    [roomCode]
  );

  const handleToggleWhiteboard = useCallback(() => {
    if (canWriteWb) {
      setLocalWbOpen(false);
      handleSetStage(stageMode === "whiteboard" ? "none" : "whiteboard");
      return;
    }
    if (stageMode === "whiteboard") {
      return;
    }
    setLocalWbOpen((v) => !v);
  }, [canWriteWb, stageMode, handleSetStage]);

  // Keyboard shortcuts (M, V, S, W, A, C, P, T)
  useEffect(() => {
    if (!joined) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const k = e.key.toLowerCase();
      if (k === "m") void handleToggleMic();
      else if (k === "v") void handleToggleCam();
    else if (k === "s") void handleToggleScreen();
    else if (k === "w") handleToggleWhiteboard();
    else if (k === "p") handleSetStage(stageMode === "pomodoro" ? "none" : "pomodoro");
    else if (k === "t") handleSetStage(stageMode === "generic-timer" ? "none" : "generic-timer");
    else if (k === "a") setAiOpen((v) => !v);
    else if (k === "c") setChatOpen((v) => !v);
    else if (k === "u") setParticipantsOpen((v) => !v);
    else if (e.key === "Escape") setEnlargedSocketId(null);
  };
  window.addEventListener("keydown", onKeyDown);
  return () => window.removeEventListener("keydown", onKeyDown);
}, [joined, stageMode, handleToggleMic, handleToggleCam, handleToggleScreen, handleSetStage, handleToggleWhiteboard]);

const handleLeave = () => {
  getSocket().emit("room:leave", { roomCode });
  stopAllMedia();
  router.push("/dashboard");
};

const remoteSharer = useMemo(() => peers.find((p) => p.screenSharing), [peers]);

// Reset local screen-hide flag when screen sharing stops
useEffect(() => {
  if (!screenSharing && !remoteSharer) {
    setScreenHiddenLocally(false);
  }
}, [screenSharing, remoteSharer]);

const handleToggleEnlarge = useCallback((socketId: string) => {
  setEnlargedSocketId((prev) => (prev === socketId ? null : socketId));
  setHiddenSocketIds((prev) => {
    if (!prev.has(socketId)) return prev;
    const next = new Set(prev);
    next.delete(socketId);
    return next;
  });
}, []);

const handleToggleHideParticipant = useCallback((socketId: string) => {
  setEnlargedSocketId((prev) => (prev === socketId ? null : prev));
  setHiddenSocketIds((prev) => {
    const next = new Set(prev);
    if (next.has(socketId)) next.delete(socketId);
    else next.add(socketId);
    return next;
  });
}, []);

const effectiveStageMode: StageMode =
  stageMode === "whiteboard" ? "whiteboard" : localWbOpen ? "whiteboard" : stageMode;

const stageActive =
  effectiveStageMode !== "none" ||
  Boolean(enlargedSocketId) ||
  (!screenHiddenLocally && (screenSharing || Boolean(remoteSharer)));
const ecoBandwidthActive = 1 + peers.length >= 5;
// Never pause participants' live camera streams when opening Whiteboard or Timers
const pauseRemoteIdleVideo = false;

// $0 P2P Bandwidth Optimization: constrain outgoing video to 360p @ 15fps (~350 kbps) for 5+ participants
useEffect(() => {
  if (!joined) return;
  const videoTrack = localStreamRef.current?.getVideoTracks()[0];
  if (videoTrack && !screenSharing) {
    videoTrack
      .applyConstraints(
        ecoBandwidthActive
          ? { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 15 } }
          : { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }
      )
      .catch(() => { });
  }

  for (const pc of pcsRef.current.values()) {
    const videoSender = pc.getSenders().find((s) => s.track?.kind === "video");
    if (!videoSender) continue;
    const params = videoSender.getParameters();
    if (!params.encodings || params.encodings.length === 0) {
      params.encodings = [{}];
    }
    if (ecoBandwidthActive && !screenSharing) {
      params.encodings[0].maxBitrate = 350_000;
    } else {
      delete params.encodings[0].maxBitrate;
    }
    videoSender.setParameters(params).catch(() => { });
  }
}, [joined, ecoBandwidthActive, screenSharing, peers.length]);

// Build unified participant list and split Left / Right around Central Stage
const allParticipants: GridParticipant[] = useMemo(
  () => [
    {
      socketId: "local",
      name: userName,
      mateId: userMateId,
      avatar: userAvatar,
      stream: localDisplayStream,
      isLocal: true,
      micOn,
      camOn,
      handRaised,
      screenSharing,
    },
    ...peers.map((p) => ({
      socketId: p.socketId,
      name: p.name,
      mateId: p.mateId,
      avatar: p.avatar,
      stream: remoteStreams[p.socketId] ?? null,
      isLocal: false,
      micOn: p.micOn,
      camOn: p.camOn,
      handRaised: p.handRaised,
      screenSharing: p.screenSharing,
    })),
  ],
  [
    userName,
    userMateId,
    userAvatar,
    localDisplayStream,
    micOn,
    camOn,
    handRaised,
    screenSharing,
    peers,
    remoteStreams,
  ]
);

const enlargedParticipant = useMemo(
  () =>
    enlargedSocketId
      ? allParticipants.find((p) => p.socketId === enlargedSocketId) ?? null
      : null,
  [allParticipants, enlargedSocketId]
);

const visibleParticipants = useMemo(() => {
  if (allTilesHidden) return [];
  const filtered = allParticipants.filter(
    (p) => !hiddenSocketIds.has(p.socketId) && p.socketId !== enlargedSocketId
  );
  if (tileOrder.length === 0) return filtered;
  const rank = new Map(tileOrder.map((id, idx) => [id, idx]));
  return [...filtered].sort((a, b) => {
    const ra = rank.get(a.socketId) ?? Number.MAX_SAFE_INTEGER;
    const rb = rank.get(b.socketId) ?? Number.MAX_SAFE_INTEGER;
    return ra - rb;
  });
}, [allParticipants, allTilesHidden, hiddenSocketIds, enlargedSocketId, tileOrder]);

// Distribute participants Left / Right around Central Stage (respecting local drag sideOverrides)
const { leftParticipants, rightParticipants } = useMemo(() => {
  if (visibleParticipants.length === 0) {
    return { leftParticipants: [] as GridParticipant[], rightParticipants: [] as GridParticipant[] };
  }
  const left: GridParticipant[] = [];
  const right: GridParticipant[] = [];
  visibleParticipants.forEach((p, idx) => {
    const side = sideOverrides[p.socketId] ?? (idx % 2 === 0 ? "left" : "right");
    if (side === "left") left.push(p);
    else right.push(p);
  });
  return { leftParticipants: left, rightParticipants: right };
}, [visibleParticipants, sideOverrides]);

const handleDropToSide = useCallback(
  (side: "left" | "right", draggedId?: string) => {
    const id = draggedId || draggingSocketId;
    if (!id) return;
    setSideOverrides((prev) => ({ ...prev, [id]: side }));
    setDraggingSocketId(null);
  },
  [draggingSocketId]
);

const handleSwapTilesInGrid = useCallback(
  (targetSocketId: string) => {
    const sourceId = draggingSocketId;
    if (!sourceId || sourceId === targetSocketId) return;
    const currentOrder = visibleParticipants.map((p) => p.socketId);
    const srcIdx = currentOrder.indexOf(sourceId);
    const tgtIdx = currentOrder.indexOf(targetSocketId);
    if (srcIdx === -1 || tgtIdx === -1) return;
    const next = [...currentOrder];
    [next[srcIdx], next[tgtIdx]] = [next[tgtIdx], next[srcIdx]];
    setTileOrder(next);
    setDraggingSocketId(null);
  },
  [draggingSocketId, visibleParticipants]
);

if (!joined) {
  return (
    <PreJoinLobby
      roomCode={roomCode}
      title={initialTitle}
      subject={initialSubject}
      userName={userName}
      userMateId={userMateId}
      onJoin={handleJoinFromLobby}
    />
  );
}

return (
  <div className="h-screen bg-[#070709] text-[#F5F5F7] flex flex-col overflow-hidden">
    {/* Studio Top Bar */}
    <header className="px-4 py-2.5 border-b border-white/[0.06] bg-[#070709] flex flex-wrap items-center justify-between gap-3 z-30">
      <div className="flex items-center gap-3 min-w-0">
        <BrandWordmark size="sm" showText={false} />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-semibold tracking-tight text-[#F5F5F7] truncate max-w-[200px] sm:max-w-xs">
              {initialTitle}
            </h1>
            <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-[#141418] border border-white/[0.08] font-mono text-[10px] text-[#9E9EA9]">
              {roomCode}
            </span>
            {ecoBandwidthActive && (
              <span
                className="px-2 py-0.5 rounded bg-[#141418] border border-[#EF233C]/40 font-mono text-[10px] text-[#EF233C]"
                title="5+ peers: camera throttled to 360p @ 15fps (~350 kbps) for smooth P2P"
              >
                360p ECO
              </span>
            )}
          </div>
          {initialSubject && (
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#EF233C] truncate">
              {initialSubject}
            </p>
          )}
        </div>
      </div>

      {/* Synced Pomodoro HUD Pill + Local Tiles Toggle */}
      <div className="flex items-center gap-2">
        {(allTilesHidden || hiddenSocketIds.size > 0 || screenHiddenLocally) && (
          <button
            type="button"
            onClick={() => {
              setAllTilesHidden(false);
              setHiddenSocketIds(new Set());
              setScreenHiddenLocally(false);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#141418] border border-[#FACC15]/40 text-[11px] font-medium text-[#FACC15] hover:bg-[#1B1B21] transition-colors"
            title="Restore minimized/hidden screens"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Restore View</span>
          </button>
        )}
        <PomodoroTimer
          pomodoro={pomodoro}
          isStageActive={stageMode === "pomodoro"}
          onCastStage={() =>
            handleSetStage(stageMode === "pomodoro" ? "none" : "pomodoro")
          }
          onStart={() => getSocket().emit("pomodoro:start", { roomCode })}
          onPause={() => getSocket().emit("pomodoro:pause", { roomCode })}
          onStop={() => getSocket().emit("pomodoro:stop", { roomCode })}
        />
      </div>
    </header>

    {/* Main Workspace */}
    <div className="flex-1 min-h-0 flex gap-3 p-3 overflow-hidden relative">
      {stageActive ? (
        <div className="flex-1 min-w-0 min-h-0 flex flex-col lg:flex-row gap-3">
          {/* Mobile Horizontal Participant Strip */}
          {visibleParticipants.length > 0 && (
            <div className="lg:hidden h-36 shrink-0">
              <VideoGrid
                explicitParticipants={visibleParticipants}
                layout="strip"
                pauseVideoWhenIdle={pauseRemoteIdleVideo}
                speakerId={selectedSpeakerId}
                onToggleEnlarge={handleToggleEnlarge}
                onToggleHide={handleToggleHideParticipant}
              />
            </div>
          )}

          {/* Desktop Left Surrounding Participants (Drop Zone) */}
          {(leftParticipants.length > 0 || draggingSocketId) && (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = e.dataTransfer.getData("text/plain");
                    handleDropToSide("left", id);
                  }}
                  className={`hidden lg:block w-52 xl:w-60 shrink-0 h-full rounded-xl transition-colors ${draggingSocketId
                    ? "border-2 border-dashed border-[#FACC15]/50 bg-[#141418]/40 p-1"
                    : ""
                    }`}
                >
                  {leftParticipants.length > 0 ? (
                    <VideoGrid
                      explicitParticipants={leftParticipants}
                      layout="column"
                      pauseVideoWhenIdle={pauseRemoteIdleVideo}
                      speakerId={selectedSpeakerId}
                      draggableTiles
                      onTileDragStart={setDraggingSocketId}
                      onTileDragEnd={() => setDraggingSocketId(null)}
                      onToggleEnlarge={handleToggleEnlarge}
                      onToggleHide={handleToggleHideParticipant}
                    />
                  ) : (
                    <div className="h-full flex items-center justify-center text-center px-3 font-mono text-[10px] uppercase tracking-wider text-[#FACC15]">
                      Drop Left
                    </div>
                  )}
                </div>
              )}

              {/* Central Stage */}
              <div className="flex-1 min-w-0 min-h-0">
                {enlargedParticipant ? (
                  <div className="w-full h-full flex flex-col gap-2">
                    <div className="px-3 py-1.5 rounded-lg bg-[#141418] border border-white/[0.08] flex items-center justify-between text-[11px]">
                      <span className="font-mono text-[#9E9EA9]">
                        LOCAL FOCUS · ONLY VISIBLE TO YOU
                      </span>
                      <button
                        type="button"
                        onClick={() => setEnlargedSocketId(null)}
                        className="font-mono text-[#FACC15] hover:underline"
                      >
                        Exit Enlarge (Esc)
                      </button>
                    </div>
                    <div className="flex-1 min-h-0">
                      <VideoTile
                        {...enlargedParticipant}
                        enlarged
                        speakerId={selectedSpeakerId}
                        onToggleEnlarge={handleToggleEnlarge}
                      />
                    </div>
                  </div>
                ) : effectiveStageMode === "whiteboard" ? (
                  <CollaborativeWhiteboard
                    roomCode={roomCode}
                    roomTitle={initialTitle}
                    pages={wbPages}
                    syncedActivePageId={wbActivePageId}
                    strokes={wbStrokes}
                    liveStrokes={Object.values(wbLiveStrokes)}
                    background={wbBg}
                    selfMateId={userMateId}
                    hostMateId={hostMateId}
                    isHost={isRoomHost}
                    canWrite={canWriteWb}
                    hasPendingRequest={hasPendingWbRequest}
                    peers={peers.map((p) => ({ name: p.name, mateId: p.mateId }))}
                    writers={wbWriters}
                    writeRequests={wbRequests}
                    onFocusPage={(pageId) => {
                      if (!canWriteWb) return;
                      setWbActivePageId(pageId);
                      getSocket().emit("whiteboard:page-focus", { roomCode, pageId });
                    }}
                    onEmitLiveStroke={(live) =>
                      getSocket().emit("whiteboard:stroke-live", { roomCode, live })
                    }
                    onEmitStroke={(stroke) => {
                      if (!canWriteWb) return;
                      setWbStrokes((prev) => [...prev, stroke]);
                      getSocket().emit("whiteboard:stroke", { roomCode, stroke });
                    }}
                    onUpdateStroke={(stroke) => {
                      if (!canWriteWb) return;
                      setWbStrokes((prev) => {
                        const exists = prev.some((s) => s.id === stroke.id);
                        return exists
                          ? prev.map((s) => (s.id === stroke.id ? stroke : s))
                          : [...prev, stroke];
                      });
                      getSocket().emit("whiteboard:stroke-update", { roomCode, stroke });
                    }}
                    onDeleteStroke={(strokeId) => {
                      if (!canWriteWb) return;
                      setWbStrokes((prev) => prev.filter((s) => s.id !== strokeId));
                      getSocket().emit("whiteboard:stroke-delete", { roomCode, strokeId });
                    }}
                    onUndo={(pageId) => {
                      if (!canWriteWb) return;
                      getSocket().emit("whiteboard:undo", { roomCode, pageId });
                    }}
                    onRedo={(pageId) => {
                      if (!canWriteWb) return;
                      getSocket().emit("whiteboard:redo", { roomCode, pageId });
                    }}
                    onClearPage={(pageId) => {
                      if (!canWriteWb) return;
                      getSocket().emit("whiteboard:clear", { roomCode, pageId });
                    }}
                    onAddPage={() => {
                      if (!canWriteWb) return;
                      getSocket().emit("whiteboard:page-add", { roomCode });
                    }}
                    onDeletePage={(pageId) => {
                      if (!canWriteWb) return;
                      getSocket().emit("whiteboard:page-delete", { roomCode, pageId });
                    }}
                    onChangeBg={(background) => {
                      if (!canWriteWb) return;
                      setWbBg(background);
                      getSocket().emit("whiteboard:bg", { roomCode, background });
                    }}
                    onRequestWrite={() =>
                      getSocket().emit("whiteboard:request-write", { roomCode })
                    }
                    onCancelWriteRequest={() =>
                      getSocket().emit("whiteboard:cancel-request", { roomCode })
                    }
                    onGrantWrite={(targetMateId) =>
                      getSocket().emit("whiteboard:grant-write", { roomCode, targetMateId })
                    }
                    onRevokeWrite={(targetMateId) =>
                      getSocket().emit("whiteboard:revoke-write", { roomCode, targetMateId })
                    }
                    onRevokeAllWrite={() =>
                      getSocket().emit("whiteboard:revoke-all", { roomCode })
                    }
                    onAskAiWithBoard={(base64Png) => {
                      setPendingBoardSnapshot(base64Png);
                      setAiOpen(true);
                    }}
                    isEnlarged={allTilesHidden}
                    onToggleEnlarge={() => setAllTilesHidden((v) => !v)}
                    onClose={() => {
                      setLocalWbOpen(false);
                      if (canWriteWb) handleSetStage("none");
                    }}
                  />
                ) : effectiveStageMode === "pomodoro" || effectiveStageMode === "generic-timer" ? (
                  <StageTimerCast
                    mode={effectiveStageMode}
                    pomodoro={pomodoro}
                    genericTimer={genericTimer}
                    goals={studyGoals}
                    selfName={userName}
                    selfMateId={userMateId}
                    peers={peers.map((p) => ({ name: p.name, mateId: p.mateId }))}
                    onPomodoroStart={() => getSocket().emit("pomodoro:start", { roomCode })}
                    onPomodoroPause={() => getSocket().emit("pomodoro:pause", { roomCode })}
                    onPomodoroStop={() => getSocket().emit("pomodoro:stop", { roomCode })}
                    onPomodoroReset={(phase) =>
                      getSocket().emit("pomodoro:reset", { roomCode, phase })
                    }
                    onPomodoroConfigure={(cfg) =>
                      getSocket().emit("pomodoro:configure", { roomCode, ...cfg })
                    }
                    onAddGoal={(text) => getSocket().emit("goals:add", { roomCode, text })}
                    onToggleGoal={(goalId) =>
                      getSocket().emit("goals:toggle", { roomCode, goalId })
                    }
                    onDeleteGoal={(goalId) =>
                      getSocket().emit("goals:delete", { roomCode, goalId })
                    }
                    onGenericConfigure={(mode, durationMs) =>
                      getSocket().emit("generic-timer:configure", {
                        roomCode,
                        mode,
                        durationMs,
                      })
                    }
                    onGenericStart={() => getSocket().emit("generic-timer:start", { roomCode })}
                    onGenericPause={() => getSocket().emit("generic-timer:pause", { roomCode })}
                    onGenericReset={() => getSocket().emit("generic-timer:reset", { roomCode })}
                    onExitStage={() => handleSetStage("none")}
                  />
                ) : screenSharing && !screenHiddenLocally ? (
                  <ScreenStageViewer
                    stream={localScreenStream}
                    sharerName={`${userName} (You)`}
                    isFullLocal={allTilesHidden}
                    onToggleFullLocal={() => setAllTilesHidden((v) => !v)}
                    onHideLocal={() => setScreenHiddenLocally(true)}
                  />
                ) : remoteSharer && !screenHiddenLocally ? (
                  <ScreenStageViewer
                    stream={remoteStreams[remoteSharer.socketId] ?? null}
                    sharerName={remoteSharer.name}
                    isFullLocal={allTilesHidden}
                    onToggleFullLocal={() => setAllTilesHidden((v) => !v)}
                    onHideLocal={() => setScreenHiddenLocally(true)}
                  />
                ) : null}
              </div>

              {/* Desktop Right Surrounding Participants (Drop Zone) */}
              {(rightParticipants.length > 0 || draggingSocketId) && (
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "move";
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const id = e.dataTransfer.getData("text/plain");
                        handleDropToSide("right", id);
                      }}
                      className={`hidden lg:block w-52 xl:w-60 shrink-0 h-full rounded-xl transition-colors ${draggingSocketId
                        ? "border-2 border-dashed border-[#FACC15]/50 bg-[#141418]/40 p-1"
                        : ""
                        }`}
                    >
                      {rightParticipants.length > 0 ? (
                        <VideoGrid
                          explicitParticipants={rightParticipants}
                          layout="column"
                          pauseVideoWhenIdle={pauseRemoteIdleVideo}
                          speakerId={selectedSpeakerId}
                          draggableTiles
                          onTileDragStart={setDraggingSocketId}
                          onTileDragEnd={() => setDraggingSocketId(null)}
                          onToggleEnlarge={handleToggleEnlarge}
                          onToggleHide={handleToggleHideParticipant}
                        />
                      ) : (
                        <div className="h-full flex items-center justify-center text-center px-3 font-mono text-[10px] uppercase tracking-wider text-[#FACC15]">
                          Drop Right
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
              <div className="flex-1 min-w-0 min-h-0">
                {visibleParticipants.length > 0 ? (
                  <VideoGrid
                    explicitParticipants={visibleParticipants}
                    layout="grid"
                    speakerId={selectedSpeakerId}
                    draggableTiles
                    onTileDragStart={setDraggingSocketId}
                    onTileDragEnd={() => setDraggingSocketId(null)}
                    onTileDrop={handleSwapTilesInGrid}
                    onToggleEnlarge={handleToggleEnlarge}
                    onToggleHide={handleToggleHideParticipant}
                  />
                ) : (
                  <div className="w-full h-full rounded-xl bg-[#0E0E11] border border-white/[0.08] flex flex-col items-center justify-center p-6 text-center gap-3">
                    <p className="text-sm font-medium text-[#F5F5F7]">
                      Participant video screens are minimized locally
                    </p>
                    <p className="text-xs text-[#9E9EA9]">
                      Audio remains active. Only your view is affected.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setAllTilesHidden(false);
                        setHiddenSocketIds(new Set());
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-fiery text-xs font-semibold text-white"
                    >
                      <Eye className="w-4 h-4" />
                      Show Video Screens
                    </button>
                  </div>
                )}
              </div>
        )}

              {/* Collapsible Side Drawers */}
              {participantsOpen && (
                <ParticipantsPanel
                  participants={allParticipants}
                  enlargedSocketId={enlargedSocketId}
                  hiddenSocketIds={hiddenSocketIds}
                  allTilesHidden={allTilesHidden}
                  onToggleEnlarge={handleToggleEnlarge}
                  onToggleHideParticipant={handleToggleHideParticipant}
                  onToggleHideAllTiles={() => setAllTilesHidden((v) => !v)}
                  onOpenInvite={() => setInviteOpen(true)}
                  onClose={() => setParticipantsOpen(false)}
                />
              )}

              {chatOpen && (
                <ChatPanel
                  messages={chatMessages}
                  selfMateId={userMateId}
                  onSendMessage={(message) =>
                    getSocket().emit("chat:send", { roomCode, message })
                  }
                  onClose={() => setChatOpen(false)}
                />
              )}

              {aiOpen && (
                <MeetMasterDrawer
                  roomCode={roomCode}
                  roomTitle={initialTitle}
                  roomSubject={initialSubject}
                  studyGoals={studyGoals}
                  recentChat={chatMessages}
                  pendingBoardSnapshot={pendingBoardSnapshot}
                  onClearBoardSnapshot={() => setPendingBoardSnapshot(null)}
                  onShareToChat={(markdown) => {
                    getSocket().emit("chat:send", {
                      roomCode,
                      message: markdown,
                      isAiShare: true,
                    });
                    addToast({ type: "success", title: "Shared AI response to Room Chat" });
                  }}
                  onClose={() => setAiOpen(false)}
                />
              )}
            </div>

      {/* Invite Modal */}
          {inviteOpen && (
            <InviteByIdModal
              roomCode={roomCode}
              onClose={() => setInviteOpen(false)}
            />
          )}

          {/* Floating Bottom Control Dock */}
          <ControlsDock
            micOn={micOn}
            camOn={camOn}
            screenSharing={screenSharing}
            handRaised={handRaised}
            stageMode={effectiveStageMode}
            chatOpen={chatOpen}
            participantsOpen={participantsOpen}
            aiOpen={aiOpen}
            pomodoroOpen={effectiveStageMode === "pomodoro"}
            genericTimerOpen={effectiveStageMode === "generic-timer"}
            peerCount={1 + peers.length}
            microphones={microphones}
            speakers={speakers}
            cameras={cameras}
            selectedMicId={selectedMicId}
            selectedCamId={selectedCamId}
            selectedSpeakerId={selectedSpeakerId}
            sinkSupported={sinkSupported}
            devicesRefreshing={devicesRefreshing}
            micLevel={micLevel}
            onSelectMic={(id) => void handleSwitchMic(id)}
            onSelectCam={(id) => void handleSwitchCam(id)}
            onSelectSpeaker={handleSwitchSpeaker}
            onRefreshDevices={() => void refreshDevices()}
            onTestSpeaker={() => void playSpeakerTestChime(selectedSpeakerId || undefined)}
            onToggleMic={() => void handleToggleMic()}
            onToggleCam={() => void handleToggleCam()}
            onToggleScreen={handleToggleScreen}
            onToggleHand={handleToggleHand}
            onTogglePomodoro={() =>
              handleSetStage(stageMode === "pomodoro" ? "none" : "pomodoro")
            }
            onToggleGenericTimer={() =>
              handleSetStage(stageMode === "generic-timer" ? "none" : "generic-timer")
            }
            onToggleWhiteboard={handleToggleWhiteboard}
            onToggleAi={() => setAiOpen((v) => !v)}
            onToggleChat={() => setChatOpen((v) => !v)}
            onToggleParticipants={() => setParticipantsOpen((v) => !v)}
            onOpenInvite={() => setInviteOpen(true)}
            onLeave={handleLeave}
          />
        </div>
      );
}
