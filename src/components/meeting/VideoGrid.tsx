"use client";

import React, { useEffect, useRef, useState } from "react";
import type { RoomPeer } from "@/types/socket";
import { applyMediaSinkId } from "@/hooks/useMediaDevices";
import { EyeOff, GripVertical, Hand, Maximize2, MicOff, Minimize2, MonitorUp } from "lucide-react";

export interface GridParticipant {
  socketId: string;
  name: string;
  mateId: string;
  avatar?: string;
  stream: MediaStream | null;
  isLocal?: boolean;
  micOn: boolean;
  camOn: boolean;
  handRaised?: boolean;
  screenSharing?: boolean;
}

interface VideoTileProps extends GridParticipant {
  compact?: boolean;
  enlarged?: boolean;
  pauseVideoWhenIdle?: boolean;
  speakerId?: string;
  draggableTile?: boolean;
  onTileDragStart?: (socketId: string) => void;
  onTileDragEnd?: () => void;
  onTileDrop?: (targetSocketId: string) => void;
  onToggleEnlarge?: (socketId: string) => void;
  onToggleHide?: (socketId: string) => void;
}

function useActiveSpeaker(stream: MediaStream | null, micOn: boolean): boolean {
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (!stream || !micOn || stream.getAudioTracks().length === 0) {
      setSpeaking(false);
      return;
    }

    let AudioCtx: typeof AudioContext | undefined;
    try {
      AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    } catch {
      return;
    }
    if (!AudioCtx) return;

    let ctx: AudioContext | null = null;
    let rafId = 0;

    try {
      ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      let lastCheck = 0;

      const tick = (ts: number) => {
        if (ts - lastCheck > 110) {
          lastCheck = ts;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length;
          setSpeaking(avg > 18);
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    } catch {
      // Ignore AudioContext restriction errors
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (ctx) {
        ctx.close().catch(() => { });
      }
    };
  }, [stream, micOn]);

  return speaking;
}

export function VideoTile({
  socketId,
  name,
  mateId,
  avatar,
  stream,
  isLocal = false,
  micOn,
  camOn,
  handRaised = false,
  screenSharing = false,
  compact = false,
  enlarged = false,
  pauseVideoWhenIdle = false,
  speakerId,
  draggableTile = false,
  onTileDragStart,
  onTileDragEnd,
  onTileDrop,
  onToggleEnlarge,
  onToggleHide,
}: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const isSpeaking = useActiveSpeaker(stream, micOn);

  const idlePaused = Boolean(
    pauseVideoWhenIdle && !isLocal && !isSpeaking && !screenSharing && !enlarged
  );

  const hasVideo = Boolean(
    stream &&
    stream.getVideoTracks().length > 0 &&
    (camOn || screenSharing) &&
    !idlePaused
  );

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = stream;
    if (!isLocal) {
      void applyMediaSinkId(el, speakerId);
    }
    if (idlePaused) {
      el.pause();
    } else if (stream) {
      el.play().catch(() => { });
    }
  }, [stream, hasVideo, idlePaused, isLocal, speakerId]);

  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  return (
    <div
      draggable={Boolean(draggableTile && !enlarged)}
      onDragStart={(e) => {
        if (!draggableTile || enlarged) return;
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", socketId);
        onTileDragStart?.(socketId);
      }}
      onDragEnd={() => onTileDragEnd?.()}
      onDragOver={(e) => {
        if (!onTileDrop) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
      }}
      onDrop={(e) => {
        if (!onTileDrop) return;
        e.preventDefault();
        const draggedId = e.dataTransfer.getData("text/plain");
        if (draggedId && draggedId !== socketId) {
          onTileDrop(socketId);
        }
      }}
      className={`group relative rounded-[12px] overflow-hidden bg-[#121216] transition-all duration-200 flex items-center justify-center ${
        draggableTile && !enlarged ? "cursor-grab active:cursor-grabbing" : ""
      } ${enlarged
        ? "w-full h-full min-h-[260px]"
        : compact
          ? "h-32 sm:h-36 w-full min-w-[170px] sm:min-w-0"
          : "w-full h-full min-h-[200px]"
        } ${isSpeaking
          ? "ring-1 ring-[#EF233C] shadow-[0_0_20px_rgba(239,35,60,0.18)] border border-[#EF233C]/60"
          : "border border-white/[0.08]"
        }`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isLocal}
        className={`w-full h-full ${screenSharing && enlarged ? "object-contain bg-black" : "object-cover"
          } ${isLocal && !screenSharing ? "-scale-x-100" : ""} ${hasVideo ? "block" : "hidden"
          }`}
      />

      {!hasVideo && (
        <div className="flex flex-col items-center justify-center p-4">
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatar}
              alt={name}
              className={`${compact ? "w-11 h-11" : enlarged ? "w-24 h-24" : "w-16 h-16"
                } rounded-full object-cover border border-white/[0.14]`}
            />
          ) : (
            <div
              className={`${compact
                ? "w-11 h-11 text-sm"
                : enlarged
                  ? "w-24 h-24 text-3xl"
                  : "w-16 h-16 text-xl"
                } rounded-full bg-[#1B1B21] border border-white/[0.1] flex items-center justify-center font-mono font-semibold text-[#F5F5F7]`}
            >
              {initials || "M"}
            </div>
          )}
        </div>
      )}

      {/* Top-left local view actions (Enlarge / Hide locally) */}
      {(onToggleEnlarge || onToggleHide) && (
        <div
          className={`absolute top-2.5 left-2.5 flex items-center gap-1 transition-opacity ${enlarged ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"
            }`}
        >
          {onToggleEnlarge && (
            <button
              type="button"
              onClick={() => onToggleEnlarge(socketId)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#070709]/80 hover:bg-[#141418] border border-white/[0.12] text-[10px] font-mono text-[#F5F5F7] backdrop-blur-md transition-colors"
              title={
                enlarged
                  ? "Restore normal view (Esc)"
                  : "Enlarge locally (only visible to you)"
              }
              aria-label={enlarged ? `Restore ${name}` : `Enlarge ${name}`}
            >
              {enlarged ? (
                <>
                  <Minimize2 className="w-3 h-3 text-[#FACC15]" />
                  <span>Restore</span>
                </>
              ) : (
                <Maximize2 className="w-3 h-3" />
              )}
            </button>
          )}
          {onToggleHide && !enlarged && (
            <button
              type="button"
              onClick={() => onToggleHide(socketId)}
              className="p-1 rounded-lg bg-[#070709]/80 hover:bg-[#141418] border border-white/[0.12] text-[#9E9EA9] hover:text-[#FACC15] backdrop-blur-md transition-colors"
              title="Minimize/hide locally (only for you)"
              aria-label={`Hide ${name} locally`}
            >
              <EyeOff className="w-3 h-3" />
            </button>
          )}
          {draggableTile && !enlarged && (
            <span
              className="p-1 rounded-lg bg-[#070709]/70 border border-white/[0.08] text-[#9E9EA9] backdrop-blur-md"
              title="Drag screen left or right"
            >
              <GripVertical className="w-3 h-3" />
            </span>
          )}
        </div>
      )}

      {/* Live dynamic hardware/state badges */}
      {(screenSharing || handRaised) && (
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          {screenSharing && (
            <span className="px-2 py-0.5 rounded-md bg-[#070709]/85 border border-[#EF233C]/50 font-mono text-[10px] font-medium text-[#F5F5F7] inline-flex items-center gap-1">
              <MonitorUp className="w-3 h-3 text-[#EF233C]" />
              LIVE
            </span>
          )}
          {handRaised && (
            <span className="p-1.5 rounded-md bg-[#FACC15] text-[#070709] shadow-lg">
              <Hand className="w-3.5 h-3.5" />
            </span>
          )}
        </div>
      )}

      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
        <div className="px-2.5 py-1 rounded-lg bg-[#070709]/75 backdrop-blur-md border border-white/[0.08] flex items-center gap-1.5 min-w-0">
          <span className="text-[11px] font-medium text-[#F5F5F7] truncate">
            {name}
            {isLocal ? " (You)" : ""}
          </span>
          <span className="font-mono text-[10px] text-[#FACC15]/90 shrink-0">{mateId}</span>
        </div>

        {!micOn && (
          <span className="p-1.5 rounded-lg bg-[#EF233C]/90 text-white shrink-0">
            <MicOff className="w-3 h-3" />
          </span>
        )}
      </div>
    </div>
  );
}

interface VideoGridProps {
  localPeer?: {
    name: string;
    mateId: string;
    avatar: string;
    micOn: boolean;
    camOn: boolean;
    handRaised: boolean;
    screenSharing: boolean;
  };
  localStream?: MediaStream | null;
  peers?: RoomPeer[];
  remoteStreams?: Record<string, MediaStream>;
  explicitParticipants?: GridParticipant[];
  layout?: "grid" | "column" | "strip";
  filmstrip?: boolean;
  pauseVideoWhenIdle?: boolean;
  speakerId?: string;
  draggableTiles?: boolean;
  onTileDragStart?: (socketId: string) => void;
  onTileDragEnd?: () => void;
  onTileDrop?: (targetSocketId: string) => void;
  onToggleEnlarge?: (socketId: string) => void;
  onToggleHide?: (socketId: string) => void;
}

export function VideoGrid({
  localPeer,
  localStream = null,
  peers = [],
  remoteStreams = {},
  explicitParticipants,
  layout,
  filmstrip = false,
  pauseVideoWhenIdle = false,
  speakerId,
  draggableTiles = false,
  onTileDragStart,
  onTileDragEnd,
  onTileDrop,
  onToggleEnlarge,
  onToggleHide,
}: VideoGridProps) {
  const effectiveLayout = layout ?? (filmstrip ? "strip" : "grid");

  const items: GridParticipant[] = explicitParticipants ?? [
    ...(localPeer
      ? [
        {
          socketId: "local",
          name: localPeer.name,
          mateId: localPeer.mateId,
          avatar: localPeer.avatar,
          stream: localStream,
          isLocal: true,
          micOn: localPeer.micOn,
          camOn: localPeer.camOn,
          handRaised: localPeer.handRaised,
          screenSharing: localPeer.screenSharing,
        },
      ]
      : []),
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
  ];

  if (effectiveLayout === "column") {
    return (
      <div className="flex flex-col gap-2.5 h-full overflow-y-auto pr-0.5 justify-center">
        {items.map((item) => (
          <VideoTile
            key={item.socketId}
            {...item}
            compact
            pauseVideoWhenIdle={pauseVideoWhenIdle}
            speakerId={speakerId}
            draggableTile={draggableTiles}
            onTileDragStart={onTileDragStart}
            onTileDragEnd={onTileDragEnd}
            onTileDrop={onTileDrop}
            onToggleEnlarge={onToggleEnlarge}
            onToggleHide={onToggleHide}
          />
        ))}
      </div>
    );
  }

  if (effectiveLayout === "strip") {
    return (
      <div className="flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-y-auto p-0.5 h-full">
        {items.map((item) => (
          <VideoTile
            key={item.socketId}
            {...item}
            compact
            pauseVideoWhenIdle={pauseVideoWhenIdle}
            speakerId={speakerId}
            draggableTile={draggableTiles}
            onTileDragStart={onTileDragStart}
            onTileDragEnd={onTileDragEnd}
            onTileDrop={onTileDrop}
            onToggleEnlarge={onToggleEnlarge}
            onToggleHide={onToggleHide}
          />
        ))}
      </div>
    );
  }

  const totalCount = items.length;
  const gridCols =
    totalCount === 1
      ? "grid-cols-1 max-w-4xl mx-auto"
      : totalCount === 2
        ? "grid-cols-1 md:grid-cols-2"
        : totalCount <= 4
          ? "grid-cols-1 sm:grid-cols-2"
          : totalCount <= 6
            ? "grid-cols-2 lg:grid-cols-3"
            : "grid-cols-2 lg:grid-cols-4";

  return (
    <div className={`grid ${gridCols} gap-3 w-full h-full auto-rows-fr`}>
      {items.map((item) => (
        <VideoTile
          key={item.socketId}
          {...item}
          pauseVideoWhenIdle={pauseVideoWhenIdle}
          speakerId={speakerId}
          draggableTile={draggableTiles}
          onTileDragStart={onTileDragStart}
          onTileDragEnd={onTileDragEnd}
          onTileDrop={onTileDrop}
          onToggleEnlarge={onToggleEnlarge}
          onToggleHide={onToggleHide}
        />
      ))}
    </div>
  );
}
