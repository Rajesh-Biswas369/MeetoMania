"use client";

import React, { useState } from "react";
import { useToast } from "@/components/ToastContext";
import { isValidMateId, normalizeMateId } from "@/lib/mateId";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AnimatedBackground } from "@/components/ui/animated-background";
import { Check, Copy, Send } from "lucide-react";

interface InviteByIdModalProps {
  roomCode: string;
  onClose: () => void;
}

export function InviteByIdModal({ roomCode, onClose }: InviteByIdModalProps) {
  const { addToast } = useToast();
  const [tab, setTab] = useState<"id" | "link">("id");
  const [mateIdInput, setMateIdInput] = useState("");
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/room/${roomCode}`
      : `/room/${roomCode}`;

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    addToast({ type: "success", title: "Meeting link copied to clipboard" });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeMateId(mateIdInput);
    if (!isValidMateId(normalized)) {
      addToast({
        type: "error",
        title: "Invalid 6-character MM ID",
        description: "Use 6 characters (A–Z and 2–9, excluding 0, O, 1, I, L).",
      });
      return;
    }

    setSending(true);
    try {
      const res = await fetch("/api/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toMateId: normalized, roomCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to send invite");
      }
      addToast({
        type: "success",
        title: `Invite sent to ${data.targetUser?.name || normalized}`,
        description: `Code ${normalized} notified in real time.`,
      });
      setMateIdInput("");
    } catch (err) {
      addToast({
        type: "error",
        title: "Invite failed",
        description: err instanceof Error ? err.message : "Could not send invite",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[calc(100vw-2rem)] max-w-md overflow-hidden box-border p-5 sm:p-6">
        <DialogHeader className="min-w-0 pr-6">
          <DialogTitle>Invite Participants</DialogTitle>
          <DialogDescription>
            Send a live MM ID ring or copy the direct room link.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 w-full gap-1 p-1 rounded-xl bg-[#0E0E11] border border-white/[0.08] min-w-0">
          <AnimatedBackground
            defaultValue={tab}
            onValueChange={(val) => {
              if (val === "id" || val === "link") setTab(val);
            }}
            className="bg-[#1B1B21] border border-white/[0.1]"
          >
            <button
              type="button"
              data-id="id"
              className="w-full min-w-0 justify-center py-2 px-2 text-xs font-semibold text-[#9E9EA9] data-[checked=true]:text-[#F5F5F7] truncate"
            >
              Invite by MM ID
            </button>
            <button
              type="button"
              data-id="link"
              className="w-full min-w-0 justify-center py-2 px-2 text-xs font-semibold text-[#9E9EA9] data-[checked=true]:text-[#F5F5F7] truncate"
            >
              Share Link
            </button>
          </AnimatedBackground>
        </div>

        {tab === "id" ? (
          <form onSubmit={handleSendInvite} className="space-y-4 w-full min-w-0">
            <div className="min-w-0">
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#9E9EA9] mb-1.5">
                Permanent 6-Character MM ID
              </label>
              <input
                type="text"
                maxLength={6}
                value={mateIdInput}
                onChange={(e) => setMateIdInput(e.target.value.toUpperCase())}
                placeholder="K7M9P2"
                className="w-full min-w-0 px-4 py-3 rounded-xl bg-[#0E0E11] border border-white/[0.08] text-center font-mono text-lg font-bold tracking-[0.35em] text-[#FACC15] placeholder:tracking-normal placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:text-[#5E5E69] focus:outline-none focus:border-[#FACC15]/50"
              />
              <p className="text-[11px] text-[#5E5E69] mt-2 leading-relaxed">
                Online users receive an instant chime notification; offline users receive it in
                their Dashboard inbox.
              </p>
            </div>

            <button
              type="submit"
              disabled={sending || mateIdInput.trim().length !== 6}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-fiery text-sm font-semibold text-white transition-all disabled:opacity-50"
            >
              <Send className="w-4 h-4 shrink-0" />
              {sending ? "Sending Invite..." : "Send Study Invite"}
            </button>
          </form>
        ) : (
          <div className="space-y-4 w-full min-w-0">
            <div className="p-2.5 sm:p-3 rounded-xl bg-[#0E0E11] border border-white/[0.08] flex items-center gap-2 w-full min-w-0">
              <input
                type="text"
                readOnly
                value={shareUrl}
                onClick={(e) => e.currentTarget.select()}
                aria-label="Room link"
                className="min-w-0 flex-1 bg-transparent border-0 text-xs font-mono text-[#9E9EA9] truncate focus:outline-none select-all"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold shrink-0 transition-colors ${
                  copied
                    ? "bg-[#FACC15]/15 border-[#FACC15]/50 text-[#FACC15]"
                    : "bg-[#1B1B21] hover:bg-[#24242C] border-white/[0.1] text-[#F5F5F7]"
                }`}
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-[#FACC15]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copied ? "Copied!" : "Copy"}
              </button>
            </div>
            <p className="text-xs text-[#9E9EA9]">
              Room Slug: <span className="font-mono text-[#F5F5F7]">{roomCode}</span>
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
