"use client";

import { useCallback, useEffect, useState } from "react";

export const PREF_MIC_KEY = "mm_pref_mic_id";
export const PREF_CAM_KEY = "mm_pref_cam_id";
export const PREF_SPEAKER_KEY = "mm_pref_speaker_id";

export interface SavedDevicePrefs {
  micId: string;
  camId: string;
  speakerId: string;
}

export function loadSavedDevicePrefs(): SavedDevicePrefs {
  if (typeof window === "undefined") {
    return { micId: "", camId: "", speakerId: "" };
  }
  try {
    return {
      micId: localStorage.getItem(PREF_MIC_KEY) || "",
      camId: localStorage.getItem(PREF_CAM_KEY) || "",
      speakerId: localStorage.getItem(PREF_SPEAKER_KEY) || "",
    };
  } catch {
    return { micId: "", camId: "", speakerId: "" };
  }
}

export function saveDevicePref(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function supportsSetSinkId(): boolean {
  return (
    typeof HTMLMediaElement !== "undefined" &&
    "setSinkId" in HTMLMediaElement.prototype
  );
}

export async function applyMediaSinkId(
  el: HTMLMediaElement | null,
  speakerId?: string
): Promise<void> {
  if (!el || !supportsSetSinkId()) return;
  const mediaEl = el as HTMLMediaElement & {
    setSinkId: (sinkId: string) => Promise<void>;
  };
  try {
    await mediaEl.setSinkId(speakerId || "default");
  } catch {
    // Fallback silently to default system output if device is disconnected/busy
  }
}

export interface MediaDeviceOption {
  deviceId: string;
  label: string;
  kind: MediaDeviceKind;
}

function normalizeDeviceList(
  devices: MediaDeviceInfo[],
  kind: MediaDeviceKind,
  fallbackPrefix: string
): MediaDeviceOption[] {
  const seen = new Set<string>();
  const result: MediaDeviceOption[] = [];

  for (const d of devices) {
    if (d.kind !== kind) continue;
    const id = d.deviceId ?? "";
    if (id && seen.has(id)) continue;
    if (id) seen.add(id);

    const idx = result.length + 1;
    const cleanLabel = d.label?.trim() || `${fallbackPrefix} ${idx}`;
    result.push({
      deviceId: id,
      label: cleanLabel,
      kind,
    });
  }

  return result;
}

export function useMediaDevices() {
  const [microphones, setMicrophones] = useState<MediaDeviceOption[]>([]);
  const [speakers, setSpeakers] = useState<MediaDeviceOption[]>([]);
  const [cameras, setCameras] = useState<MediaDeviceOption[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [sinkSupported, setSinkSupported] = useState(true);

  useEffect(() => {
    setSinkSupported(supportsSetSinkId());
  }, []);

  const refreshDevices = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) {
      return { microphones: [], speakers: [], cameras: [] };
    }
    setRefreshing(true);
    try {
      const raw = await navigator.mediaDevices.enumerateDevices();
      const mics = normalizeDeviceList(raw, "audioinput", "Microphone");
      const spks = normalizeDeviceList(raw, "audiooutput", "Speaker");
      const cams = normalizeDeviceList(raw, "videoinput", "Camera");
      setMicrophones(mics);
      setSpeakers(spks);
      setCameras(cams);
      return { microphones: mics, speakers: spks, cameras: cams };
    } catch {
      return { microphones: [], speakers: [], cameras: [] };
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void refreshDevices();
    if (typeof navigator === "undefined" || !navigator.mediaDevices) return;

    const handleDeviceChange = () => {
      void refreshDevices();
    };
    navigator.mediaDevices.addEventListener("devicechange", handleDeviceChange);
    return () => {
      navigator.mediaDevices.removeEventListener("devicechange", handleDeviceChange);
    };
  }, [refreshDevices]);

  return {
    microphones,
    speakers,
    cameras,
    refreshing,
    sinkSupported,
    refreshDevices,
  };
}

export async function acquireAudioTrackWithFallback(deviceId?: string): Promise<{
  track: MediaStreamTrack | null;
  stream: MediaStream | null;
  usedDeviceId: string;
  fallbackReason?: string;
}> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return {
      track: null,
      stream: null,
      usedDeviceId: "",
      fallbackReason: "Browser does not support microphone capture.",
    };
  }

  const baseAudio: MediaTrackConstraints = {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  };

  if (deviceId) {
    try {
      const exactStream = await navigator.mediaDevices.getUserMedia({
        audio: { ...baseAudio, deviceId: { exact: deviceId } },
        video: false,
      });
      const track = exactStream.getAudioTracks()[0] ?? null;
      return { track, stream: exactStream, usedDeviceId: deviceId };
    } catch (exactErr) {
      const errName =
        exactErr instanceof DOMException || exactErr instanceof Error
          ? exactErr.name
          : "";
      // Windows Bluetooth HFP/HSP headsets often reject strict exact constraints until ideal retries
      if (errName === "OverconstrainedError" || errName === "NotReadableError" || errName === "AbortError") {
        try {
          const idealStream = await navigator.mediaDevices.getUserMedia({
            audio: { ...baseAudio, deviceId: { ideal: deviceId } },
            video: false,
          });
          const track = idealStream.getAudioTracks()[0] ?? null;
          return {
            track,
            stream: idealStream,
            usedDeviceId: track?.getSettings().deviceId || deviceId,
            fallbackReason:
              errName === "NotReadableError"
                ? "Bluetooth/selected mic was busy; connected using relaxed device profile."
                : undefined,
          };
        } catch {
          // Fall through to default mic
        }
      }
      try {
        const defaultStream = await navigator.mediaDevices.getUserMedia({
          audio: baseAudio,
          video: false,
        });
        const track = defaultStream.getAudioTracks()[0] ?? null;
        return {
          track,
          stream: defaultStream,
          usedDeviceId: track?.getSettings().deviceId || "",
          fallbackReason:
            "Selected microphone could not be opened (Bluetooth profile may be busy). Switched to default microphone.",
        };
      } catch {
        return {
          track: null,
          stream: null,
          usedDeviceId: "",
          fallbackReason: "Microphone permission unavailable or device disconnected.",
        };
      }
    }
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: baseAudio,
      video: false,
    });
    const track = stream.getAudioTracks()[0] ?? null;
    return {
      track,
      stream,
      usedDeviceId: track?.getSettings().deviceId || "",
    };
  } catch {
    return {
      track: null,
      stream: null,
      usedDeviceId: "",
      fallbackReason: "Microphone unavailable or permission denied.",
    };
  }
}

export async function acquireVideoTrackWithFallback(deviceId?: string): Promise<{
  track: MediaStreamTrack | null;
  stream: MediaStream | null;
  usedDeviceId: string;
}> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return { track: null, stream: null, usedDeviceId: "" };
  }

  if (deviceId) {
    try {
      const exactStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { deviceId: { exact: deviceId } },
      });
      const track = exactStream.getVideoTracks()[0] ?? null;
      return { track, stream: exactStream, usedDeviceId: deviceId };
    } catch {
      try {
        const idealStream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { deviceId: { ideal: deviceId } },
        });
        const track = idealStream.getVideoTracks()[0] ?? null;
        return {
          track,
          stream: idealStream,
          usedDeviceId: track?.getSettings().deviceId || "",
        };
      } catch {
        // Fall through
      }
    }
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: true,
    });
    const track = stream.getVideoTracks()[0] ?? null;
    return {
      track,
      stream,
      usedDeviceId: track?.getSettings().deviceId || "",
    };
  } catch {
    return { track: null, stream: null, usedDeviceId: "" };
  }
}

function createChimeWavBlobUrl(): string {
  const sampleRate = 22050;
  const durationSec = 0.38;
  const numSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const freq = t < 0.16 ? 587.33 : 880; // D5 -> A5
    const env = Math.exp(-t * 9) * 0.35;
    const sample = Math.max(-1, Math.min(1, Math.sin(2 * Math.PI * freq * t) * env));
    view.setInt16(44 + i * 2, sample * 32767, true);
  }

  const blob = new Blob([buffer], { type: "audio/wav" });
  return URL.createObjectURL(blob);
}

export async function playSpeakerTestChime(speakerId?: string): Promise<void> {
  if (typeof window === "undefined") return;
  const url = createChimeWavBlobUrl();
  const audio = new Audio(url);
  audio.volume = 0.75;
  await applyMediaSinkId(audio, speakerId);
  audio.onended = () => URL.revokeObjectURL(url);
  audio.onerror = () => URL.revokeObjectURL(url);
  try {
    await audio.play();
  } catch {
    URL.revokeObjectURL(url);
  }
}

export function useMicLevel(stream: MediaStream | null, active: boolean): number {
  const [level, setLevel] = useState(0);

  useEffect(() => {
    if (!active || !stream || stream.getAudioTracks().length === 0) {
      setLevel(0);
      return;
    }

    let AudioCtx: typeof AudioContext | undefined;
    try {
      AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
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
      let lastTick = 0;

      const tick = (ts: number) => {
        if (ts - lastTick > 75) {
          lastTick = ts;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length;
          const pct = Math.min(100, Math.round((avg / 64) * 100));
          setLevel(pct);
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    } catch {
      setLevel(0);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (ctx) {
        ctx.close().catch(() => {});
      }
    };
  }, [stream, active]);

  return level;
}
