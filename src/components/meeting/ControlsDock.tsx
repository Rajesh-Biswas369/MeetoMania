"use client";

import React, { useState } from "react";
import type { StageMode } from "@/types/socket";
import { Dock, DockIcon, DockItem, DockLabel } from "@/components/ui/dock";
import {
  MorphingPopover,
  MorphingPopoverContent,
  MorphingPopoverTrigger,
} from "@/components/ui/morphing-popover";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorUp,
  Hand,
  Timer,
  PenTool,
  Gamepad2,
  Sparkles,
  MessageSquare,
  UserPlus,
  Users,
  PhoneOff,
  Clock,
  SlidersHorizontal,
  RefreshCw,
  Volume2,
} from "lucide-react";
import type { MediaDeviceOption } from "@/hooks/useMediaDevices";

interface ControlsDockProps {
  micOn: boolean;
  camOn: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  stageMode: StageMode;
  chatOpen: boolean;
  participantsOpen: boolean;
  aiOpen: boolean;
  pomodoroOpen: boolean;
  genericTimerOpen: boolean;
  peerCount: number;
  microphones: MediaDeviceOption[];
  speakers: MediaDeviceOption[];
  cameras: MediaDeviceOption[];
  selectedMicId: string;
  selectedCamId: string;
  selectedSpeakerId: string;
  sinkSupported: boolean;
  devicesRefreshing: boolean;
  micLevel: number;
  onSelectMic: (deviceId: string) => void;
  onSelectCam: (deviceId: string) => void;
  onSelectSpeaker: (deviceId: string) => void;
  onRefreshDevices: () => void;
  onTestSpeaker: () => void;
  onToggleMic: () => void;
  onToggleCam: () => void;
  onToggleScreen: () => void;
  onToggleHand: () => void;
  onTogglePomodoro: () => void;
  onToggleGenericTimer: () => void;
  onSetStage: (mode: StageMode) => void;
  onToggleAi: () => void;
  onToggleChat: () => void;
  onToggleParticipants: () => void;
  onOpenInvite: () => void;
  onLeave: () => void;
}

export function ControlsDock({
  micOn,
  camOn,
  screenSharing,
  handRaised,
  stageMode,
  chatOpen,
  participantsOpen,
  aiOpen,
  pomodoroOpen,
  genericTimerOpen,
  peerCount,
  microphones,
  speakers,
  cameras,
  selectedMicId,
  selectedCamId,
  selectedSpeakerId,
  sinkSupported,
  devicesRefreshing,
  micLevel,
  onSelectMic,
  onSelectCam,
  onSelectSpeaker,
  onRefreshDevices,
  onTestSpeaker,
  onToggleMic,
  onToggleCam,
  onToggleScreen,
  onToggleHand,
  onTogglePomodoro,
  onToggleGenericTimer,
  onSetStage,
  onToggleAi,
  onToggleChat,
  onToggleParticipants,
  onOpenInvite,
  onLeave,
}: ControlsDockProps) {
  const [toolsOpen, setToolsOpen] = useState(false);
  const [gamesOpen, setGamesOpen] = useState(false);
  const [devicesOpen, setDevicesOpen] = useState(false);

  return (
    <div className="relative z-30 flex items-center justify-center px-3 py-2.5 bg-[#070709]">
      <Dock>
        {/* Mic */}
        <DockItem
          onClick={onToggleMic}
          title={micOn ? "Mute Mic (M)" : "Unmute Mic (M)"}
          ariaLabel={micOn ? "Mute Mic" : "Unmute Mic"}
          className={
            micOn
              ? "bg-[#1B1B21] border-white/[0.08] text-[#F5F5F7] hover:border-white/[0.2]"
              : "bg-[#EF233C] border-[#EF233C] text-white"
          }
        >
          <DockLabel>{micOn ? "Mute · M" : "Unmute · M"}</DockLabel>
          <DockIcon>
            {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          </DockIcon>
        </DockItem>

        {/* Camera */}
        <DockItem
          onClick={onToggleCam}
          title={camOn ? "Camera Off (V)" : "Camera On (V)"}
          ariaLabel={camOn ? "Turn Camera Off" : "Turn Camera On"}
          className={
            camOn
              ? "bg-[#1B1B21] border-white/[0.08] text-[#F5F5F7] hover:border-white/[0.2]"
              : "bg-[#EF233C] border-[#EF233C] text-white"
          }
        >
          <DockLabel>{camOn ? "Camera · V" : "Camera Off · V"}</DockLabel>
          <DockIcon>
            {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
          </DockIcon>
        </DockItem>

        {/* Audio & Video Device Settings Popover */}
        <MorphingPopover
          open={devicesOpen}
          onOpenChange={(open) => {
            setDevicesOpen(open);
            if (open) {
              setToolsOpen(false);
              setGamesOpen(false);
              onRefreshDevices();
            }
          }}
        >
          <MorphingPopoverTrigger
            className={`inline-flex h-10 items-center justify-center gap-1.5 px-2.5 rounded-xl border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF233C]/60 ${
              devicesOpen
                ? "bg-[#F5F5F7] border-white text-[#070709]"
                : "bg-[#1B1B21] border-white/[0.08] text-[#F5F5F7] hover:border-white/[0.2]"
            }`}
            title="Audio, Bluetooth & Camera Settings"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </MorphingPopoverTrigger>
          <MorphingPopoverContent className="bottom-12 left-0 w-72 sm:w-80 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9E9EA9]">
                Audio &amp; Video Devices
              </span>
              <button
                type="button"
                onClick={onRefreshDevices}
                disabled={devicesRefreshing}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0E0E11] hover:bg-[#1B1B21] border border-white/[0.08] font-mono text-[10px] text-[#9E9EA9] hover:text-[#F5F5F7] disabled:opacity-50"
                title="Refresh connected devices"
                aria-label="Refresh Devices"
              >
                <RefreshCw className={`w-3 h-3 ${devicesRefreshing ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block font-mono text-[10px] text-[#9E9EA9]">
                Microphone
              </label>
              <select
                value={selectedMicId}
                onChange={(e) => onSelectMic(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0E0E11] border border-white/[0.08] text-xs text-[#F5F5F7] focus:outline-none focus:border-[#EF233C]/45"
              >
                <option value="">Default Microphone</option>
                {microphones.map((d, idx) => (
                  <option key={d.deviceId || idx} value={d.deviceId}>
                    {d.label}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2 pt-0.5">
                <span className="font-mono text-[9px] text-[#5E5E69]">LEVEL</span>
                <div className="flex-1 h-1.5 rounded-full bg-[#0E0E11] overflow-hidden border border-white/[0.05]">
                  <div
                    className="h-full transition-all duration-75 rounded-full bg-gradient-to-r from-[#EF233C] to-[#FACC15]"
                    style={{ width: `${micOn ? micLevel : 0}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block font-mono text-[10px] text-[#9E9EA9]">
                Speaker Output
              </label>
              <div className="flex items-center gap-1.5">
                {sinkSupported ? (
                  <select
                    value={selectedSpeakerId}
                    onChange={(e) => onSelectSpeaker(e.target.value)}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#0E0E11] border border-white/[0.08] text-xs text-[#F5F5F7] focus:outline-none focus:border-[#EF233C]/45"
                  >
                    <option value="">System Default Speaker</option>
                    {speakers.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#0E0E11] border border-white/[0.06] text-[11px] text-[#5E5E69] truncate">
                    System Default Speaker
                  </div>
                )}
                <button
                  type="button"
                  onClick={onTestSpeaker}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0E0E11] hover:bg-[#1B1B21] border border-white/[0.08] text-[11px] text-[#FACC15] shrink-0"
                  title="Test selected speaker"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Test</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block font-mono text-[10px] text-[#9E9EA9]">
                Camera
              </label>
              <select
                value={selectedCamId}
                onChange={(e) => onSelectCam(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0E0E11] border border-white/[0.08] text-xs text-[#F5F5F7] focus:outline-none focus:border-[#EF233C]/45"
              >
                <option value="">Default Camera</option>
                {cameras.map((d, idx) => (
                  <option key={d.deviceId || idx} value={d.deviceId}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
          </MorphingPopoverContent>
        </MorphingPopover>

        {/* Screen Share */}
        <DockItem
          onClick={onToggleScreen}
          title={screenSharing ? "Stop Share (S)" : "Share Screen (S)"}
          ariaLabel="Share Screen"
          className={
            screenSharing
              ? "bg-[#F5F5F7] border-white text-[#070709]"
              : "bg-[#1B1B21] border-white/[0.08] text-[#F5F5F7] hover:border-white/[0.2]"
          }
        >
          <DockLabel>Share Screen · S</DockLabel>
          <DockIcon>
            <MonitorUp className="w-4 h-4" />
          </DockIcon>
        </DockItem>

        {/* Raise Hand */}
        <DockItem
          onClick={onToggleHand}
          title={handRaised ? "Lower Hand" : "Raise Hand"}
          ariaLabel="Raise Hand"
          className={
            handRaised
              ? "bg-[#FACC15] border-[#FACC15] text-[#070709]"
              : "bg-[#1B1B21] border-white/[0.08] text-[#F5F5F7] hover:border-white/[0.2]"
          }
        >
          <DockLabel>{handRaised ? "Lower Hand" : "Raise Hand"}</DockLabel>
          <DockIcon>
            <Hand className="w-4 h-4" />
          </DockIcon>
        </DockItem>

        <div className="hidden sm:block w-px h-6 bg-white/[0.08] mx-0.5" />

        {/* Study Timers MorphingPopover */}
        <MorphingPopover
          open={toolsOpen}
          onOpenChange={(open) => {
            setToolsOpen(open);
            if (open) {
              setGamesOpen(false);
              setDevicesOpen(false);
            }
          }}
        >
          <MorphingPopoverTrigger
            className={`inline-flex h-10 items-center justify-center gap-1.5 px-3 rounded-xl border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF233C]/60 ${
              pomodoroOpen || genericTimerOpen
                ? "bg-[#F5F5F7] border-white text-[#070709]"
                : "bg-[#1B1B21] border-white/[0.08] text-[#F5F5F7] hover:border-white/[0.2]"
            }`}
            title="Study Timers (P / T)"
          >
            <Timer className="w-4 h-4" />
            <span className="hidden md:inline">Timers</span>
          </MorphingPopoverTrigger>
          <MorphingPopoverContent className="bottom-12 left-0 w-60 space-y-1">
            <button
              type="button"
              onClick={() => {
                onTogglePomodoro();
                setToolsOpen(false);
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#F5F5F7] hover:bg-[#1B1B21] transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Timer className="w-3.5 h-3.5 text-[#EF233C]" />
                Cast Pomodoro Stage
              </span>
              <span className="font-mono text-[10px] text-[#5E5E69]">P</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleGenericTimer();
                setToolsOpen(false);
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#F5F5F7] hover:bg-[#1B1B21] transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-[#9E9EA9]" />
                Cast General Timer
              </span>
              <span className="font-mono text-[10px] text-[#5E5E69]">T</span>
            </button>
          </MorphingPopoverContent>
        </MorphingPopover>

        {/* Collaborative Whiteboard */}
        <DockItem
          onClick={() => onSetStage(stageMode === "whiteboard" ? "none" : "whiteboard")}
          title="Collaborative Whiteboard (W)"
          ariaLabel="Whiteboard"
          className={
            stageMode === "whiteboard"
              ? "bg-[#F5F5F7] border-white text-[#070709]"
              : "bg-[#1B1B21] border-white/[0.08] text-[#F5F5F7] hover:border-white/[0.2]"
          }
        >
          <DockLabel>Whiteboard · W</DockLabel>
          <DockIcon>
            <PenTool className="w-4 h-4" />
          </DockIcon>
        </DockItem>

        {/* Break Games MorphingPopover */}
        <MorphingPopover
          open={gamesOpen}
          onOpenChange={(open) => {
            setGamesOpen(open);
            if (open) {
              setToolsOpen(false);
              setDevicesOpen(false);
            }
          }}
        >
          <MorphingPopoverTrigger
            className={`inline-flex h-10 items-center justify-center gap-1.5 px-3 rounded-xl border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15]/60 ${
              stageMode === "table-tennis" || stageMode === "badminton"
                ? "bg-[#FACC15] border-[#FACC15] text-[#070709] font-semibold"
                : "bg-[#1B1B21] border-white/[0.08] text-[#F5F5F7] hover:border-[#FACC15]/40"
            }`}
            title="Break Games"
          >
            <Gamepad2 className="w-4 h-4" />
            <span className="hidden md:inline">Games</span>
          </MorphingPopoverTrigger>
          <MorphingPopoverContent className="bottom-12 left-0 w-48 space-y-1">
            <button
              type="button"
              onClick={() => {
                onSetStage(stageMode === "table-tennis" ? "none" : "table-tennis");
                setGamesOpen(false);
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#F5F5F7] hover:bg-[#1B1B21]"
            >
              <span>Table Tennis</span>
              {stageMode === "table-tennis" && (
                <span className="font-mono text-[10px] text-[#EF233C]">ON</span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                onSetStage(stageMode === "badminton" ? "none" : "badminton");
                setGamesOpen(false);
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#F5F5F7] hover:bg-[#1B1B21]"
            >
              <span>Badminton</span>
              {stageMode === "badminton" && (
                <span className="font-mono text-[10px] text-[#EF233C]">ON</span>
              )}
            </button>
            {(stageMode === "table-tennis" || stageMode === "badminton") && (
              <button
                type="button"
                onClick={() => {
                  onSetStage("none");
                  setGamesOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 rounded-lg text-[11px] text-[#EF233C] hover:bg-[#1B1B21]"
              >
                Exit Game Stage
              </button>
            )}
          </MorphingPopoverContent>
        </MorphingPopover>

        {/* Meet Master AI */}
        <DockItem
          onClick={onToggleAi}
          title="Meet Master AI (A)"
          ariaLabel="Meet Master AI"
          className={
            aiOpen
              ? "bg-fiery border-[#EF233C] text-white"
              : "bg-[#1B1B21] border-white/[0.08] text-[#F5F5F7] hover:border-[#EF233C]/50"
          }
        >
          <DockLabel>Meet Master · A</DockLabel>
          <DockIcon>
            <Sparkles className={`w-4 h-4 ${aiOpen ? "text-white" : "text-[#EF233C]"}`} />
            <span className="hidden sm:inline text-xs font-semibold">AI</span>
          </DockIcon>
        </DockItem>

        {/* Chat */}
        <DockItem
          onClick={onToggleChat}
          title="Room Chat (C)"
          ariaLabel="Room Chat"
          className={
            chatOpen
              ? "bg-[#F5F5F7] border-white text-[#070709]"
              : "bg-[#1B1B21] border-white/[0.08] text-[#F5F5F7] hover:border-white/[0.2]"
          }
        >
          <DockLabel>Room Chat · C</DockLabel>
          <DockIcon>
            <MessageSquare className="w-4 h-4" />
          </DockIcon>
        </DockItem>

        {/* Participants Drawer */}
        <DockItem
          onClick={onToggleParticipants}
          title="Participants (U)"
          ariaLabel="Participants"
          className={
            participantsOpen
              ? "bg-[#F5F5F7] border-white text-[#070709]"
              : "bg-[#1B1B21] border-white/[0.08] text-[#F5F5F7] hover:border-[#FACC15]/40"
          }
        >
          <DockLabel>Participants · {peerCount}</DockLabel>
          <DockIcon>
            <Users className="w-4 h-4" />
            <span
              className={`font-mono text-[11px] tabular-nums ${
                participantsOpen ? "text-[#070709]" : "text-[#FACC15]"
              }`}
            >
              {peerCount}
            </span>
          </DockIcon>
        </DockItem>

        {/* Invite */}
        <DockItem
          onClick={onOpenInvite}
          title="Invite by 6-char MM ID or Link"
          ariaLabel="Invite Participants"
          className="bg-[#1B1B21] border-white/[0.08] text-[#F5F5F7] hover:border-[#FACC15]/40"
        >
          <DockLabel>Invite</DockLabel>
          <DockIcon>
            <UserPlus className="w-4 h-4" />
          </DockIcon>
        </DockItem>

        {/* Leave Call */}
        <DockItem
          onClick={onLeave}
          title="Leave Study Session"
          ariaLabel="Leave Study Session"
          className="bg-[#EF233C] hover:bg-[#DC2626] border-[#EF233C] text-white"
        >
          <DockLabel>Leave Studio</DockLabel>
          <DockIcon>
            <PhoneOff className="w-4 h-4" />
          </DockIcon>
        </DockItem>
      </Dock>
    </div>
  );
}
