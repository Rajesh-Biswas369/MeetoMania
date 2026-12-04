"use client";

import React from "react";
import type { GridParticipant } from "@/components/meeting/VideoGrid";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Eye,
  EyeOff,
  Hand,
  Maximize2,
  MicOff,
  Minimize2,
  MonitorUp,
  UserPlus,
  VideoOff,
  X,
} from "lucide-react";

interface ParticipantsPanelProps {
  participants: GridParticipant[];
  enlargedSocketId: string | null;
  hiddenSocketIds: Set<string>;
  allTilesHidden: boolean;
  onToggleEnlarge: (socketId: string) => void;
  onToggleHideParticipant: (socketId: string) => void;
  onToggleHideAllTiles: () => void;
  onOpenInvite: () => void;
  onClose: () => void;
}

export function ParticipantsPanel({
  participants,
  enlargedSocketId,
  hiddenSocketIds,
  allTilesHidden,
  onToggleEnlarge,
  onToggleHideParticipant,
  onToggleHideAllTiles,
  onOpenInvite,
  onClose,
}: ParticipantsPanelProps) {
  return (
    <aside className="w-full sm:w-80 lg:w-96 h-full bg-[#0E0E12] rounded-xl flex flex-col overflow-hidden border border-white/[0.08] shadow-2xl">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-[#F5F5F7]">Participants</h3>
            <span className="px-1.5 py-0.5 rounded bg-[#141418] border border-white/[0.08] font-mono text-[10px] text-[#FACC15]">
              {participants.length}
            </span>
          </div>
          <p className="font-mono text-[10px] text-[#5E5E69]">
            Enlarge & hide controls are private to you
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21]"
          aria-label="Close participants panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Bar */}
      <div className="px-3 py-2.5 border-b border-white/[0.06] bg-[#0B0B0E] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggleHideAllTiles}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
            allTilesHidden
              ? "bg-[#FACC15] border-[#FACC15] text-[#070709]"
              : "bg-[#141418] border-white/[0.08] text-[#9E9EA9] hover:text-[#F5F5F7]"
          }`}
        >
          {allTilesHidden ? (
            <>
              <Eye className="w-3.5 h-3.5" />
              <span>Show Video Tiles</span>
            </>
          ) : (
            <>
              <EyeOff className="w-3.5 h-3.5" />
              <span>Minimize Video Tiles</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenInvite}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-fiery text-xs font-semibold text-white transition-all"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Invite</span>
        </button>
      </div>

      {/* Participant List */}
      <ScrollArea className="flex-1">
        <div className="p-3 space-y-2">
          {participants.map((p) => {
            const isEnlarged = enlargedSocketId === p.socketId;
            const isHidden = hiddenSocketIds.has(p.socketId);
            const initials = p.name
              .split(" ")
              .filter(Boolean)
              .slice(0, 2)
              .map((part) => part[0]?.toUpperCase())
              .join("");

            return (
              <div
                key={p.socketId}
                className={`p-3 rounded-xl border transition-colors flex items-center justify-between gap-2.5 ${
                  isEnlarged
                    ? "bg-[#1B1B21] border-[#EF233C]/50"
                    : "bg-[#141418] border-white/[0.06]"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {p.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.avatar}
                      alt={p.name}
                      className="w-8 h-8 rounded-full object-cover border border-white/[0.12] shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#1B1B21] border border-white/[0.1] flex items-center justify-center font-mono text-xs font-semibold text-[#F5F5F7] shrink-0">
                      {initials || "M"}
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-medium text-[#F5F5F7] truncate">
                        {p.name}
                        {p.isLocal ? " (You)" : ""}
                      </span>
                      {p.handRaised && (
                        <Hand className="w-3 h-3 text-[#FACC15] shrink-0" />
                      )}
                      {p.screenSharing && (
                        <MonitorUp className="w-3 h-3 text-[#EF233C] shrink-0" />
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="font-mono text-[10px] text-[#FACC15]/90">
                        {p.mateId}
                      </span>
                      {!p.micOn && (
                        <MicOff className="w-3 h-3 text-[#EF233C]" aria-label="Muted" />
                      )}
                      {!p.camOn && (
                        <VideoOff className="w-3 h-3 text-[#5E5E69]" aria-label="Camera off" />
                      )}
                    </div>
                  </div>
                </div>

                {/* Local-only controls */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleEnlarge(p.socketId)}
                    className={`p-1.5 rounded-lg border transition-colors ${
                      isEnlarged
                        ? "bg-[#EF233C] border-[#EF233C] text-white"
                        : "bg-[#0E0E11] border-white/[0.08] text-[#9E9EA9] hover:text-[#F5F5F7] hover:border-white/[0.2]"
                    }`}
                    title={
                      isEnlarged
                        ? "Exit local enlarge"
                        : `Enlarge ${p.name} (only visible to you)`
                    }
                    aria-label={isEnlarged ? `Exit enlarge ${p.name}` : `Enlarge ${p.name}`}
                  >
                    {isEnlarged ? (
                      <Minimize2 className="w-3.5 h-3.5" />
                    ) : (
                      <Maximize2 className="w-3.5 h-3.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleHideParticipant(p.socketId)}
                    className={`p-1.5 rounded-lg border transition-colors ${
                      isHidden
                        ? "bg-[#FACC15] border-[#FACC15] text-[#070709]"
                        : "bg-[#0E0E11] border-white/[0.08] text-[#9E9EA9] hover:text-[#F5F5F7] hover:border-white/[0.2]"
                    }`}
                    title={
                      isHidden
                        ? `Show ${p.name} locally`
                        : `Minimize/hide ${p.name} locally`
                    }
                    aria-label={isHidden ? `Show ${p.name}` : `Hide ${p.name}`}
                  >
                    {isHidden ? (
                      <Eye className="w-3.5 h-3.5" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </aside>
  );
}
