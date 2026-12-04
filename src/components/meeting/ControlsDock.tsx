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
} from "lucide-react";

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
            if (open) setGamesOpen(false);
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
            if (open) setToolsOpen(false);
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
