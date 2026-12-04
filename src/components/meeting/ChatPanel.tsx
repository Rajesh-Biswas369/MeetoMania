"use client";

import React, { useEffect, useRef, useState } from "react";
import type { ChatMessagePayload } from "@/types/socket";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { Send, X } from "lucide-react";

interface ChatPanelProps {
  messages: ChatMessagePayload[];
  selfMateId: string;
  onSendMessage: (message: string) => void;
  onClose: () => void;
}

export function ChatPanel({
  messages,
  selfMateId,
  onSendMessage,
  onClose,
}: ChatPanelProps) {
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setText("");
  };

  return (
    <aside className="w-full sm:w-80 lg:w-96 h-full bg-[#0E0E12] rounded-xl flex flex-col overflow-hidden border border-white/[0.08]">
      <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-[#F5F5F7]">Room Chat</h3>
          <p className="font-mono text-[10px] text-[#5E5E69]">Markdown & KaTeX ($...$)</p>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21] transition-colors"
          aria-label="Close chat"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {messages.length === 0 ? (
          <div className="text-center py-10 text-xs text-[#5E5E69]">
            No messages yet. Share notes, formulas ($E=mc^2$), or AI outputs here.
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderMateId === selfMateId;
            return (
              <div
                key={msg.id}
                className={`rounded-xl p-3 text-xs border ${
                  msg.isAiShare
                    ? "bg-[#141418] border-white/[0.08] border-l-2 border-l-[#EF233C]"
                    : isMine
                    ? "bg-[#1B1B21] border-white/[0.1]"
                    : "bg-[#141418] border-white/[0.06]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {msg.isAiShare && (
                      <span className="font-mono text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#EF233C]/15 text-[#EF233C]">
                        AI
                      </span>
                    )}
                    <span className="font-semibold text-[#F5F5F7] truncate">
                      {msg.senderName}
                    </span>
                    <span className="font-mono text-[10px] text-[#5E5E69]">
                      {msg.senderMateId}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[#5E5E69] shrink-0">
                    {new Date(msg.timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <MarkdownRenderer content={msg.message} className="text-xs text-[#F5F5F7]" />
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={handleSubmit} className="p-3 border-t border-white/[0.06] flex gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message or LaTeX ($x^2$)..."
          className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#141418] border border-white/[0.08] text-xs text-[#F5F5F7] placeholder-[#5E5E69] focus:outline-none focus:border-[#EF233C]/50"
        />
        <button
          type="submit"
          className="p-2 rounded-xl bg-fiery text-white transition-all shrink-0"
          aria-label="Send message"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </aside>
  );
}
