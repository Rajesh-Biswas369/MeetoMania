"use client";

import React, { useEffect, useRef, useState } from "react";
import { BrandWordmark } from "@/components/BrandWordmark";
import { getSocket, getSocketServerUrl } from "@/lib/socketClient";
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
import { Mic, MicOff, RefreshCw, Users, Video, VideoOff, Volume2 } from "lucide-react";
import Link from "next/link";

interface LiveLobbyPeer {
  socketId: string;
  name: string;
  mateId: string;
  avatar: string;
}

export interface PreJoinResult {
  micOn: boolean;
  camOn: boolean;
  audioDeviceId: string;
  videoDeviceId: string;
  speakerDeviceId: string;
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
  const hasJoinedRef = useRef(false);

  const initialPrefs = useRef(loadSavedDevicePrefs());
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [audioDeviceId, setAudioDeviceId] = useState(initialPrefs.current.micId);
  const [videoDeviceId, setVideoDeviceId] = useState(initialPrefs.current.camId);
  const [speakerDeviceId, setSpeakerDeviceId] = useState(
    initialPrefs.current.speakerId
  );
  const [previewStream, setPreviewStream] = useState<MediaStream | null>(null);
  const [permissionNote, setPermissionNote] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [testingSpeaker, setTestingSpeaker] = useState(false);
  const [livePeers, setLivePeers] = useState<LiveLobbyPeer[]>([]);
  const [presenceLoaded, setPresenceLoaded] = useState(false);
  const [failedAvatars, setFailedAvatars] = useState<Set<string>>(() => new Set());

  const {
    microphones,
    speakers,
    cameras,
    refreshing,
    sinkSupported,
    refreshDevices,
  } = useMediaDevices();

  const micLevel = useMicLevel(
    previewStream,
    micOn && Boolean(previewStream?.getAudioTracks().length)
  );

  // Watch live participants currently inside this meeting room before joining
  useEffect(() => {
    let active = true;
    const normalizedRoom = roomCode.trim().toLowerCase();
    const socket = getSocket();

    fetch(`${getSocketServerUrl()}/rooms/${encodeURIComponent(normalizedRoom)}/presence`, {
      method: "GET",
      mode: "cors",
      credentials: "include",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { participants?: LiveLobbyPeer[] } | null) => {
        if (!active || !data) return;
        setLivePeers(Array.isArray(data.participants) ? data.participants : []);
        setPresenceLoaded(true);
      })
      .catch(() => {
        // Live socket updates below will populate as soon as connected
      });

    const onPresence = (data: {
      roomCode?: string;
      participants?: LiveLobbyPeer[];
    }) => {
      if (!active) return;
      if (data.roomCode && data.roomCode.toLowerCase() !== normalizedRoom) return;
      setLivePeers(Array.isArray(data.participants) ? data.participants : []);
      setPresenceLoaded(true);
    };

    const onConnect = () => {
      socket.emit("room:watch-presence", { roomCode: normalizedRoom });
    };

    socket.on("room:presence", onPresence);
    socket.on("connect", onConnect);
    if (socket.connected) {
      socket.emit("room:watch-presence", { roomCode: normalizedRoom });
    }

    return () => {
      active = false;
      socket.emit("room:unwatch-presence", { roomCode: normalizedRoom });
      socket.off("room:presence", onPresence);
      socket.off("connect", onConnect);
    };
  }, [roomCode]);

  // Stop preview tracks if user leaves without joining
  useEffect(() => {
    return () => {
      if (!hasJoinedRef.current && streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function initDevices() {
      setInitializing(true);
      setPermissionNote(null);

      // Stop old tracks first so Windows Bluetooth HFP/HSP mic lock releases cleanly
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      let acquired: MediaStream | null = null;
      const notes: string[] = [];

      // Single combined getUserMedia when using defaults so browser only prompts once
      if (!audioDeviceId && !videoDeviceId) {
        try {
          acquired = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
            video: true,
          });
        } catch {
          // Fall back gracefully below
        }
      }

      if (!acquired) {
        const [audioRes, videoRes] = await Promise.all([
          acquireAudioTrackWithFallback(audioDeviceId || undefined),
          acquireVideoTrackWithFallback(videoDeviceId || undefined),
        ]);

        if (audioRes.fallbackReason) {
          notes.push(audioRes.fallbackReason);
        }
        if (!videoRes.track) {
          if (active) setCamOn(false);
          notes.push("Camera unavailable or denied. Audio-only preview active.");
        }
        if (!audioRes.track) {
          if (active) setMicOn(false);
          notes.push("Microphone unavailable. Listen-only mode active.");
        }

        const tracks: MediaStreamTrack[] = [];
        if (audioRes.track) tracks.push(audioRes.track);
        if (videoRes.track) tracks.push(videoRes.track);
        acquired = tracks.length > 0 ? new MediaStream(tracks) : null;
      }

      if (!active) {
        acquired?.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = acquired;
      setPreviewStream(acquired);
      if (videoRef.current) {
        videoRef.current.srcObject = acquired;
      }
      if (notes.length > 0) {
        setPermissionNote(notes[0]);
      }

      // Always enumerateDevices AFTER permission succeeds so Bluetooth labels appear
      await refreshDevices();
      if (active) setInitializing(false);
    }

    void initDevices();

    return () => {
      active = false;
    };
  }, [audioDeviceId, videoDeviceId, refreshDevices]);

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

  const handleMicChange = (val: string) => {
    setAudioDeviceId(val);
    saveDevicePref(PREF_MIC_KEY, val);
  };

  const handleCamChange = (val: string) => {
    setVideoDeviceId(val);
    saveDevicePref(PREF_CAM_KEY, val);
  };

  const handleSpeakerChange = (val: string) => {
    setSpeakerDeviceId(val);
    saveDevicePref(PREF_SPEAKER_KEY, val);
  };

  const handleTestSpeaker = async () => {
    if (testingSpeaker) return;
    setTestingSpeaker(true);
    try {
      await playSpeakerTestChime(speakerDeviceId || undefined);
    } finally {
      setTimeout(() => setTestingSpeaker(false), 420);
    }
  };

  const handleJoinClick = () => {
    hasJoinedRef.current = true;
    const stream = streamRef.current;
    if (stream) {
      stream.getAudioTracks().forEach((t) => {
        t.enabled = micOn;
      });
      stream.getVideoTracks().forEach((t) => {
        t.enabled = camOn;
      });
    }
    saveDevicePref(PREF_MIC_KEY, audioDeviceId);
    saveDevicePref(PREF_CAM_KEY, videoDeviceId);
    saveDevicePref(PREF_SPEAKER_KEY, speakerDeviceId);
    onJoin({
      micOn: Boolean(stream?.getAudioTracks().length) && micOn,
      camOn: Boolean(stream?.getVideoTracks().length) && camOn,
      audioDeviceId,
      videoDeviceId,
      speakerDeviceId,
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
        {/* Local Video Preview & Audio/Video Selectors */}
        <div className="lg:col-span-3 space-y-4">
          <div className="relative aspect-video rounded-xl overflow-hidden bg-[#121216] border border-white/[0.08] shadow-2xl flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className={`w-full h-full object-cover -scale-x-100 ${
                camOn && previewStream?.getVideoTracks().length ? "block" : "hidden"
              }`}
            />

            {(!camOn || !previewStream?.getVideoTracks().length) && (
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

          {/* Device Selectors + Mic Meter + Speaker Test + Refresh */}
          <div className="p-3.5 rounded-xl bg-[#0E0E11] border border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5E5E69]">
                Audio &amp; Video Devices (Bluetooth Supported)
              </span>
              <button
                type="button"
                onClick={() => void refreshDevices()}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.08] font-mono text-[10px] text-[#9E9EA9] hover:text-[#F5F5F7] transition-colors disabled:opacity-50"
                title="Refresh connected microphones, speakers, and cameras"
                aria-label="Refresh Devices"
              >
                <RefreshCw className={`w-3 h-3 ${refreshing ? "animate-spin" : ""}`} />
                <span>Refresh Devices</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 min-w-0">
                <label className="block font-mono text-[10px] text-[#9E9EA9]">
                  Microphone
                </label>
                <select
                  value={audioDeviceId}
                  onChange={(e) => handleMicChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#141418] border border-white/[0.08] text-xs text-[#F5F5F7] focus:outline-none focus:border-[#EF233C]/45"
                >
                  <option value="">Default Microphone</option>
                  {microphones.map((d, idx) => (
                    <option key={d.deviceId || idx} value={d.deviceId}>
                      {d.label}
                    </option>
                  ))}
                </select>
                {/* Live Mic Input Level Meter */}
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="font-mono text-[9px] text-[#5E5E69] shrink-0">
                    LEVEL
                  </span>
                  <div className="flex-1 h-1.5 rounded-full bg-[#141418] overflow-hidden border border-white/[0.05]">
                    <div
                      className="h-full transition-all duration-75 rounded-full bg-gradient-to-r from-[#EF233C] to-[#FACC15]"
                      style={{ width: `${micOn ? micLevel : 0}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 min-w-0">
                <label className="block font-mono text-[10px] text-[#9E9EA9]">
                  Camera
                </label>
                <select
                  value={videoDeviceId}
                  onChange={(e) => handleCamChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#141418] border border-white/[0.08] text-xs text-[#F5F5F7] focus:outline-none focus:border-[#EF233C]/45"
                >
                  <option value="">Default Camera</option>
                  {cameras.map((d, idx) => (
                    <option key={d.deviceId || idx} value={d.deviceId}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Speaker Output Selector + Test Chime */}
            <div className="space-y-1.5 min-w-0">
              <label className="block font-mono text-[10px] text-[#9E9EA9]">
                Speaker Output
              </label>
              <div className="flex items-center gap-2">
                {sinkSupported ? (
                  <select
                    value={speakerDeviceId}
                    onChange={(e) => handleSpeakerChange(e.target.value)}
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#141418] border border-white/[0.08] text-xs text-[#F5F5F7] focus:outline-none focus:border-[#EF233C]/45"
                  >
                    <option value="">System Default Speaker</option>
                    {speakers.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#141418] border border-white/[0.06] text-xs text-[#5E5E69] truncate">
                    System Default Speaker (browser handles output routing)
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void handleTestSpeaker()}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium shrink-0 transition-colors ${
                    testingSpeaker
                      ? "bg-[#FACC15]/15 border-[#FACC15]/50 text-[#FACC15]"
                      : "bg-[#141418] hover:bg-[#1B1B21] border-white/[0.08] text-[#F5F5F7]"
                  }`}
                  title="Play test sound through selected speaker"
                >
                  <Volume2 className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>{testingSpeaker ? "Playing" : "Test"}</span>
                </button>
              </div>
            </div>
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

          <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-[#F5F5F7]">
                <span
                  className={`w-2 h-2 rounded-full ${
                    livePeers.length > 0 ? "bg-emerald-400 animate-pulse" : "bg-[#5E5E69]"
                  }`}
                />
                <Users className="w-3.5 h-3.5 text-[#9E9EA9]" />
                <span>
                  {!presenceLoaded
                    ? "Checking live participants..."
                    : livePeers.length === 0
                    ? "0 people inside right now"
                    : `${livePeers.length} ${
                        livePeers.length === 1 ? "person" : "people"
                      } live inside`}
                </span>
              </span>
              {livePeers.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 font-mono text-[10px] font-semibold text-emerald-300">
                  {livePeers.length} LIVE
                </span>
              )}
            </div>

            {livePeers.length > 0 && (
              <div className="max-h-44 overflow-y-auto space-y-2 pr-0.5">
                {livePeers.map((peer) => {
                  const showImg = Boolean(peer.avatar) && !failedAvatars.has(peer.socketId);
                  return (
                    <div
                      key={peer.socketId}
                      className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-[#0E0E11] border border-white/[0.08]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {showImg ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={peer.avatar}
                            alt={peer.name}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedAvatars((prev) => {
                                const next = new Set(prev);
                                next.add(peer.socketId);
                                return next;
                              })
                            }
                            className="w-9 h-9 rounded-full object-cover border border-white/[0.14] shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-[#1B1B21] border border-white/[0.12] flex items-center justify-center font-mono text-xs font-bold text-[#F5F5F7] shrink-0">
                            {peer.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#F5F5F7] truncate">
                            {peer.name}
                          </p>
                          <p className="font-mono text-[10px] text-[#FACC15]">
                            {peer.mateId}
                          </p>
                        </div>
                      </div>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 font-mono text-[9px] uppercase tracking-wider text-emerald-300 shrink-0">
                        In Room
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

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
