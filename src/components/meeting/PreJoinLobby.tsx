"use client";

import React, { useEffect, useRef, useState } from "react";
import { BrandWordmark } from "@/components/BrandWordmark";
import { Mic, MicOff, Video, VideoOff } from "lucide-react";
import Link from "next/link";

export interface PreJoinResult {
  micOn: boolean;
  camOn: boolean;
  audioDeviceId: string;
  videoDeviceId: string;
  stream: MediaStream | null;
}

interface PreJoinLobbyProps {
  roomCode: string;
  title: string;
  subject?: string;
  userName: string;
  userMateId: string;
  onJoin: (result: PreJoinResult) => void;
}

export function PreJoinLobby({
  roomCode,
  title,
  subject,
  userName,
  userMateId,
  onJoin,
}: PreJoinLobbyProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [audioDeviceId, setAudioDeviceId] = useState("");
  const [videoDeviceId, setVideoDeviceId] = useState("");
  const [permissionNote, setPermissionNote] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    let active = true;

    async function initDevices() {
      setInitializing(true);
      setPermissionNote(null);

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      let acquired: MediaStream | null = null;
      try {
        acquired = await navigator.mediaDevices.getUserMedia({
          audio: audioDeviceId ? { deviceId: { exact: audioDeviceId } } : true,
          video: videoDeviceId ? { deviceId: { exact: videoDeviceId } } : true,
        });
      } catch {
        try {
          acquired = await navigator.mediaDevices.getUserMedia({
            audio: audioDeviceId ? { deviceId: { exact: audioDeviceId } } : true,
            video: false,
          });
          if (active) {
            setCamOn(false);
            setPermissionNote("Camera unavailable or denied. Joining in Audio-only mode.");
          }
        } catch {
          if (active) {
            setMicOn(false);
            setCamOn(false);
            setPermissionNote(
              "Camera & microphone permissions unavailable. Joining in Listen-only mode."
            );
          }
        }
      }

      if (!active) {
        acquired?.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = acquired;
      if (videoRef.current) {
        videoRef.current.srcObject = acquired;
      }

      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (active) {
          setAudioDevices(devices.filter((d) => d.kind === "audioinput"));
          setVideoDevices(devices.filter((d) => d.kind === "videoinput"));
        }
      } catch {
        // Ignore enumerate errors
      }

      if (active) setInitializing(false);
    }

    initDevices();

    return () => {
      active = false;
    };
  }, [audioDeviceId, videoDeviceId]);

  useEffect(() => {
    const stream = streamRef.current;
    if (!stream) return;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = micOn;
    });
    stream.getVideoTracks().forEach((t) => {
      t.enabled = camOn;
    });
  }, [micOn, camOn]);

  const handleJoinClick = () => {
    const stream = streamRef.current;
    if (stream) {
      stream.getAudioTracks().forEach((t) => {
        t.enabled = micOn;
      });
      stream.getVideoTracks().forEach((t) => {
        t.enabled = camOn;
      });
    }
    onJoin({
      micOn: Boolean(stream?.getAudioTracks().length) && micOn,
      camOn: Boolean(stream?.getVideoTracks().length) && camOn,
      audioDeviceId,
      videoDeviceId,
      stream,
    });
  };

  return (
    <div className="min-h-screen bg-[#070709] hero-atmosphere text-[#F5F5F7] flex flex-col">
      <header className="px-6 h-16 border-b border-white/[0.06] bg-[#070709]/80 backdrop-blur-md flex items-center justify-between">
        <BrandWordmark size="md" />
        <Link
          href="/dashboard"
          className="font-mono text-xs text-[#9E9EA9] hover:text-[#F5F5F7] transition-colors"
        >
          ← Dashboard
        </Link>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-5 gap-8 items-center">
        {/* Local Video Preview */}
        <div className="lg:col-span-3 space-y-4">
          <div className="relative aspect-video rounded-xl overflow-hidden bg-[#121216] border border-white/[0.08] shadow-2xl flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className={`w-full h-full object-cover -scale-x-100 ${
                camOn && streamRef.current?.getVideoTracks().length ? "block" : "hidden"
              }`}
            />

            {(!camOn || !streamRef.current?.getVideoTracks().length) && (
              <div className="flex flex-col items-center justify-center text-center p-6">
                <div className="w-20 h-20 rounded-full bg-[#1B1B21] border border-white/[0.1] flex items-center justify-center font-mono text-2xl font-bold text-[#F5F5F7] mb-3">
                  {userName.charAt(0).toUpperCase()}
                </div>
                <p className="text-xs font-mono uppercase tracking-wider text-[#9E9EA9]">
                  {initializing ? "Initializing devices..." : "Camera Off"}
                </p>
              </div>
            )}

            <div className="absolute top-3 left-3 px-3 py-1 rounded-lg bg-[#070709]/80 backdrop-blur-md text-xs font-medium text-[#F5F5F7] flex items-center gap-2 border border-white/[0.08]">
              <span>{userName}</span>
              <span className="font-mono text-[11px] text-[#9E9EA9]">{userMateId}</span>
            </div>

            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMicOn((prev) => !prev)}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-all border ${
                  micOn
                    ? "bg-[#141418]/90 border-white/[0.14] text-[#F5F5F7] hover:bg-[#1B1B21]"
                    : "bg-[#EF233C] border-[#EF233C] text-white"
                }`}
                title={micOn ? "Mute microphone" : "Unmute microphone"}
                aria-label={micOn ? "Mute microphone" : "Unmute microphone"}
              >
                {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setCamOn((prev) => !prev)}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-all border ${
                  camOn
                    ? "bg-[#141418]/90 border-white/[0.14] text-[#F5F5F7] hover:bg-[#1B1B21]"
                    : "bg-[#EF233C] border-[#EF233C] text-white"
                }`}
                title={camOn ? "Turn off camera" : "Turn on camera"}
                aria-label={camOn ? "Turn off camera" : "Turn on camera"}
              >
                {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={audioDeviceId}
              onChange={(e) => setAudioDeviceId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#141418] border border-white/[0.08] text-xs text-[#9E9EA9] focus:outline-none focus:border-[#EF233C]/45"
            >
              <option value="">Default Microphone</option>
              {audioDevices.map((d, idx) => (
                <option key={d.deviceId || idx} value={d.deviceId}>
                  {d.label || `Microphone ${idx + 1}`}
                </option>
              ))}
            </select>

            <select
              value={videoDeviceId}
              onChange={(e) => setVideoDeviceId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#141418] border border-white/[0.08] text-xs text-[#9E9EA9] focus:outline-none focus:border-[#EF233C]/45"
            >
              <option value="">Default Camera</option>
              {videoDevices.map((d, idx) => (
                <option key={d.deviceId || idx} value={d.deviceId}>
                  {d.label || `Camera ${idx + 1}`}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Join Card */}
        <div className="lg:col-span-2 studio-surface rounded-2xl p-7 space-y-5">
          <div>
            <span className="inline-block px-2.5 py-1 rounded-md bg-[#0E0E11] border border-white/[0.08] text-[11px] font-mono text-[#9E9EA9]">
              {roomCode}
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-[-0.03em] text-[#F5F5F7] leading-snug">
              {title}
            </h1>
            {subject && (
              <p className="font-mono text-xs uppercase tracking-wider text-[#EF233C] mt-1.5">
                {subject}
              </p>
            )}
          </div>

          {permissionNote && (
            <div className="p-3 rounded-xl bg-[#0E0E11] border border-[#EF233C]/35 text-xs text-[#9E9EA9]">
              {permissionNote}
            </div>
          )}

          <div className="pt-2 border-t border-white/[0.06] space-y-1.5 text-xs text-[#9E9EA9]">
            <p>Active-speaker rim · Synchronized timers · Vector whiteboard</p>
            <p className="font-mono text-[11px] text-[#5E5E69]">
              Shortcuts inside room: M (Mic) · V (Video) · S (Share)
            </p>
          </div>

          <button
            type="button"
            onClick={handleJoinClick}
            className="w-full py-3.5 rounded-xl bg-fiery text-sm font-semibold text-white transition-all"
          >
            Join Study Session
          </button>
        </div>
      </main>
    </div>
  );
}
