"use client";

import React, { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { getSocket, wakeSocketServer } from "@/lib/socketClient";
import { playInviteChime } from "@/lib/audioChime";
import { useToast } from "@/components/ToastContext";
import type { LiveInvitePayload } from "@/types/socket";
import { X } from "lucide-react";

export function GlobalInviteListener() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { addToast } = useToast();
  const [incomingInvites, setIncomingInvites] = useState<LiveInvitePayload[]>([]);

  useEffect(() => {
    wakeSocketServer();
  }, []);

  useEffect(() => {
    if (status !== "authenticated" || !session?.user?.mateId) return;

    const socket = getSocket();
    const registerUser = () => {
      socket.emit("user:register", { mateId: session.user.mateId });
    };

    if (socket.connected) {
      registerUser();
    }
    socket.on("connect", registerUser);

    const onInviteReceived = (invite: LiveInvitePayload) => {
      playInviteChime();
      setIncomingInvites((prev) => {
        if (prev.some((i) => i._id === invite._id)) return prev;
        return [invite, ...prev];
      });
      window.dispatchEvent(new CustomEvent("meetmate:invite-updated"));
    };

    socket.on("invite:received", onInviteReceived);

    return () => {
      socket.off("connect", registerUser);
      socket.off("invite:received", onInviteReceived);
    };
  }, [status, session?.user?.mateId]);

  const handleRespond = async (
    invite: LiveInvitePayload,
    decision: "accepted" | "declined"
  ) => {
    setIncomingInvites((prev) => prev.filter((i) => i._id !== invite._id));
    try {
      await fetch(`/api/invites/${invite._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: decision }),
      });
      window.dispatchEvent(new CustomEvent("meetmate:invite-updated"));
      if (decision === "accepted") {
        router.push(`/room/${invite.roomCode}`);
      } else {
        addToast({ type: "info", title: "Study invite declined" });
      }
    } catch {
      addToast({ type: "error", title: "Could not respond to invite" });
    }
  };

  if (incomingInvites.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[95] flex flex-col gap-3 max-w-sm w-full px-4 sm:px-0">
      {incomingInvites.map((invite) => (
        <div
          key={invite._id}
          className="studio-glass rounded-xl p-4 border border-[#EF233C]/45 shadow-2xl animate-in fade-in slide-in-from-top-3 duration-200"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#EF233C] animate-ping" />
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#EF233C]">
                  Live Invite
                </span>
              </div>
              <p className="text-sm font-semibold text-[#F5F5F7] truncate mt-1">
                {invite.meetingTitle}
              </p>
              <p className="text-xs text-[#9E9EA9] mt-0.5">
                From <span className="text-[#F5F5F7]">{invite.fromName}</span>{" "}
                <span className="font-mono text-[#9E9EA9]">({invite.fromMateId})</span>
              </p>
            </div>
            <button
              onClick={() => handleRespond(invite, "declined")}
              className="text-[#5E5E69] hover:text-[#F5F5F7] transition-colors"
              aria-label="Dismiss invite"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-3.5 flex items-center justify-end gap-2">
            <button
              onClick={() => handleRespond(invite, "declined")}
              className="px-3 py-1.5 rounded-lg bg-[#141418] border border-white/[0.08] hover:border-white/[0.16] text-xs font-medium text-[#9E9EA9] hover:text-[#F5F5F7] transition-colors"
            >
              Decline
            </button>
            <button
              onClick={() => handleRespond(invite, "accepted")}
              className="px-3.5 py-1.5 rounded-lg bg-fiery text-xs font-semibold text-white transition-all"
            >
              Accept & Join
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
