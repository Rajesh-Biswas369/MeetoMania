"use client";

import React, { useEffect, useRef, useState } from "react";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { useToast } from "@/components/ToastContext";
import { AnimatedBackground } from "@/components/ui/animated-background";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { ChatMessagePayload, StudyGoalItem } from "@/types/socket";
import {
  BookmarkPlus,
  Copy,
  Paperclip,
  Send,
  Share2,
  Trash2,
  X,
} from "lucide-react";

type AiMode = "study" | "meeting";
type ThinkingDepth = "medium" | "high" | "xhigh";

interface AiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  hasBoard?: boolean;
  attachmentNames?: string[];
}

interface AttachmentFile {
  name: string;
  mimeType: string;
  data: string;
}

interface MeetMasterDrawerProps {
  roomCode: string;
  roomTitle: string;
  roomSubject?: string;
  studyGoals: StudyGoalItem[];
  recentChat: ChatMessagePayload[];
  pendingBoardSnapshot: string | null;
  onClearBoardSnapshot: () => void;
  onShareToChat: (markdown: string) => void;
  onClose: () => void;
}

export function MeetMasterDrawer({
  roomCode,
  roomTitle,
  roomSubject,
  studyGoals,
  recentChat,
  pendingBoardSnapshot,
  onClearBoardSnapshot,
  onShareToChat,
  onClose,
}: MeetMasterDrawerProps) {
  const { addToast } = useToast();
  const [mode, setMode] = useState<AiMode>("study");
  const [thinkingDepth, setThinkingDepth] = useState<ThinkingDepth>("high");
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [attachments, setAttachments] = useState<AttachmentFile[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [activeModel, setActiveModel] = useState("gemini-2.5-flash");
  const [interactionId, setInteractionId] = useState<string | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (pendingBoardSnapshot) {
      setMode("study");
      if (!prompt.trim()) {
        setPrompt("Analyze our whiteboard diagram/equations and explain step-by-step.");
      }
    }
  }, [pendingBoardSnapshot]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const loaded: AttachmentFile[] = [];
    for (const file of files.slice(0, 3)) {
      if (file.size > 8 * 1024 * 1024) {
        addToast({
          type: "error",
          title: `${file.name} is too large`,
          description: "Please upload images or PDFs under 8 MB.",
        });
        continue;
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      loaded.push({
        name: file.name,
        mimeType: file.type || "image/png",
        data: dataUrl,
      });
    }
    setAttachments((prev) => [...prev, ...loaded].slice(0, 4));
    e.target.value = "";
  };

  const sendPrompt = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? prompt).trim();
    if (!text && !pendingBoardSnapshot && attachments.length === 0) return;
    if (streaming) return;

    const userMsg: AiMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text || "Analyze attached study materials.",
      hasBoard: Boolean(pendingBoardSnapshot),
      attachmentNames: attachments.map((a) => a.name),
    };

    const assistantId = `a-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantId, role: "assistant", content: "" },
    ]);

    const boardToSend = pendingBoardSnapshot;
    const filesToSend = attachments;
    if (!overridePrompt) setPrompt("");
    setAttachments([]);
    onClearBoardSnapshot();
    setStreaming(true);

    try {
      const res = await fetch("/api/ai/meet-master", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: text,
          mode,
          thinkingDepth,
          previousInteractionId: interactionId,
          whiteboardImage: boardToSend || undefined,
          attachments: filesToSend,
          meetingContext:
            mode === "meeting"
              ? {
                  title: roomTitle,
                  subject: roomSubject,
                  studyGoals: studyGoals.map((g) => ({
                    text: g.text,
                    completed: g.completed,
                  })),
                  recentChat: recentChat.slice(-25).map((c) => ({
                    senderName: c.senderName,
                    message: c.message,
                  })),
                }
              : undefined,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Request failed (${res.status})`);
      }

      if (!res.body) {
        throw new Error("Empty response stream from Meet Master AI.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const payloadStr = trimmed.slice(5).trim();
          if (!payloadStr) continue;

          try {
            const evt = JSON.parse(payloadStr);
            if (evt.type === "meta") {
              if (evt.model) setActiveModel(evt.model);
              if (evt.interactionId) setInteractionId(evt.interactionId);
            } else if (evt.type === "delta" && evt.text) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: m.content + evt.text }
                    : m
                )
              );
            } else if (evt.type === "done") {
              if (evt.model) setActiveModel(evt.model);
              if (evt.interactionId) setInteractionId(evt.interactionId);
            } else if (evt.type === "error") {
              throw new Error(evt.error || "Streaming error");
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && parseErr.message !== "Unexpected end of JSON input") {
              throw parseErr;
            }
          }
        }
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Meet Master AI failed";
      addToast({ type: "error", title: "Meet Master AI Error", description: errMsg });
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, content: `> **Error:** ${errMsg}` } : m
        )
      );
    } finally {
      setStreaming(false);
    }
  };

  const handleCopy = async (content: string) => {
    await navigator.clipboard.writeText(content);
    addToast({ type: "success", title: "Copied AI response" });
  };

  const handleSaveNote = async (content: string) => {
    try {
      const res = await fetch(`/api/meetings/${roomCode}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          saveNote: {
            title: `${mode === "study" ? "Study Derivation" : "Session Summary"} (${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })})`,
            content,
          },
        }),
      });
      if (!res.ok) throw new Error("Could not save note");
      addToast({
        type: "success",
        title: "Saved to Session Study Notes",
        description: "Persisted to this room's study record.",
      });
    } catch {
      addToast({ type: "error", title: "Failed to save study note" });
    }
  };

  return (
    <aside className="w-full sm:w-[400px] lg:w-[430px] h-full bg-[#0E0E12] rounded-xl flex flex-col overflow-hidden border border-white/[0.08] shadow-2xl">
      <div className="h-[2px] w-full bg-gradient-to-r from-[#EF233C] via-[#F5F5F7]/40 to-[#FACC15]" />
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-[#F5F5F7] tracking-tight">
            Meet Master AI
          </h3>
          <p className="font-mono text-[10px] text-[#FACC15]/80">
            {activeModel}
          </p>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21]"
          aria-label="Close Meet Master AI"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Mode & Thinking Controls using Motion Primitives AnimatedBackground */}
      <div className="p-3 border-b border-white/[0.06] space-y-2.5 bg-[#0B0B0E]">
        <div className="grid grid-cols-2 p-1 rounded-xl bg-[#141418] border border-white/[0.08]">
          <AnimatedBackground
            defaultValue={mode}
            onValueChange={(val) => {
              if (val === "study" || val === "meeting") setMode(val);
            }}
            className="bg-fiery"
          >
            <button
              type="button"
              data-id="study"
              className="py-1.5 text-xs font-semibold text-[#9E9EA9] data-[checked=true]:text-white"
            >
              Study Tutor
            </button>
            <button
              type="button"
              data-id="meeting"
              className="py-1.5 text-xs font-semibold text-[#9E9EA9] data-[checked=true]:text-white"
            >
              Meeting Assistant
            </button>
          </AnimatedBackground>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#5E5E69]">
            Reasoning
          </span>
          <div className="inline-flex rounded-xl bg-[#141418] border border-white/[0.08] p-0.5">
            <AnimatedBackground
              defaultValue={thinkingDepth}
              onValueChange={(val) => {
                if (val === "medium" || val === "high" || val === "xhigh") {
                  setThinkingDepth(val);
                }
              }}
              className="bg-[#1B1B21] border border-[#FACC15]/50"
            >
              <button
                type="button"
                data-id="medium"
                className="px-2.5 py-1 font-mono text-[11px] font-medium text-[#9E9EA9] data-[checked=true]:text-[#F5F5F7]"
              >
                Medium
              </button>
              <button
                type="button"
                data-id="high"
                className="px-2.5 py-1 font-mono text-[11px] font-medium text-[#9E9EA9] data-[checked=true]:text-[#F5F5F7]"
              >
                High
              </button>
              <button
                type="button"
                data-id="xhigh"
                className="px-2.5 py-1 font-mono text-[11px] font-medium text-[#9E9EA9] data-[checked=true]:text-[#F5F5F7]"
              >
                Deep
              </button>
            </AnimatedBackground>
          </div>
        </div>

        {mode === "meeting" && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {[
              "Session Summary",
              "Key Formulas & Takeaways",
              "Action Items",
            ].map((quick) => (
              <button
                key={quick}
                type="button"
                disabled={streaming}
                onClick={() => sendPrompt(`Generate structured ${quick} from room context.`)}
                className="px-2.5 py-1 rounded-lg bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.08] text-[11px] text-[#9E9EA9] hover:text-[#F5F5F7] transition-colors"
              >
                {quick}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Scrollable Messages */}
      <ScrollArea className="flex-1">
        <div className="p-3.5 space-y-3">
          {messages.length === 0 ? (
            <div className="text-center py-10 px-4 space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#EF233C]">
                READY
              </p>
              <p className="text-xs text-[#9E9EA9] leading-relaxed">
                {mode === "study"
                  ? "Ask derivations, attach lecture PDFs or images, or analyze your active Whiteboard snapshot."
                  : "Summarize room discussions, extract key equations, and capture action items."}
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-xl p-3.5 text-xs border ${
                  msg.role === "user"
                    ? "bg-[#1B1B21] border-white/[0.1] ml-4"
                    : "bg-[#141418] border-white/[0.06] mr-2"
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#5E5E69]">
                    {msg.role === "user" ? "You" : "Meet Master"}
                  </span>
                  {msg.hasBoard && (
                    <span className="font-mono text-[10px] text-[#EF233C]">
                      + Board PNG
                    </span>
                  )}
                </div>

                {msg.attachmentNames && msg.attachmentNames.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-2">
                    {msg.attachmentNames.map((n, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded bg-[#0E0E11] border border-white/[0.08] font-mono text-[10px] text-[#9E9EA9]"
                      >
                        {n}
                      </span>
                    ))}
                  </div>
                )}

                {msg.role === "assistant" ? (
                  msg.content ? (
                    <MarkdownRenderer content={msg.content} />
                  ) : (
                    <span className="font-mono text-[11px] text-[#9E9EA9] animate-pulse">
                      Reasoning...
                    </span>
                  )
                ) : (
                  <p className="text-[#F5F5F7] whitespace-pre-wrap">{msg.content}</p>
                )}

                {msg.role === "assistant" && msg.content && !streaming && (
                  <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopy(msg.content)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0E0E11] hover:bg-[#1B1B21] border border-white/[0.08] text-[11px] text-[#9E9EA9] hover:text-[#F5F5F7]"
                    >
                      <Copy className="w-3 h-3" /> Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => onShareToChat(msg.content)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0E0E11] hover:bg-[#1B1B21] border border-white/[0.08] text-[11px] text-[#F5F5F7]"
                    >
                      <Share2 className="w-3 h-3 text-[#EF233C]" /> Share to Chat
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveNote(msg.content)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0E0E11] hover:bg-[#1B1B21] border border-white/[0.08] text-[11px] text-[#9E9EA9] hover:text-[#F5F5F7]"
                    >
                      <BookmarkPlus className="w-3 h-3" /> Save Note
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={scrollRef} />
        </div>
      </ScrollArea>

      {/* Pending Multimodal Previews */}
      {(pendingBoardSnapshot || attachments.length > 0) && (
        <div className="px-3 py-2 border-t border-white/[0.06] bg-[#0B0B0E] flex flex-wrap items-center gap-2">
          {pendingBoardSnapshot && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#141418] border border-[#EF233C]/40 font-mono text-[10px] text-[#F5F5F7]">
              <span>Whiteboard PNG Attached</span>
              <button
                type="button"
                onClick={onClearBoardSnapshot}
                className="text-[#9E9EA9] hover:text-white"
                aria-label="Remove whiteboard snapshot"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
          {attachments.map((att, idx) => (
            <div
              key={idx}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#141418] border border-white/[0.08] text-[11px] text-[#F5F5F7]"
            >
              <span className="max-w-[110px] truncate">{att.name}</span>
              <button
                type="button"
                onClick={() =>
                  setAttachments((prev) => prev.filter((_, i) => i !== idx))
                }
                aria-label={`Remove ${att.name}`}
              >
                <Trash2 className="w-3 h-3 text-[#9E9EA9] hover:text-[#EF233C]" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt();
        }}
        className="p-3 border-t border-white/[0.06] bg-[#0B0B0E] flex items-end gap-2"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,application/pdf"
          multiple
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="p-2.5 rounded-xl bg-[#141418] border border-white/[0.08] text-[#9E9EA9] hover:text-[#F5F5F7] hover:border-white/[0.16] shrink-0"
          title="Attach image or PDF"
          aria-label="Attach image or PDF"
        >
          <Paperclip className="w-4 h-4" />
        </button>

        <textarea
          rows={2}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              sendPrompt();
            }
          }}
          placeholder={
            mode === "study"
              ? "Ask a study question or derivation..."
              : "Ask for a summary or action items..."
          }
          className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#141418] border border-white/[0.08] text-xs text-[#F5F5F7] placeholder-[#5E5E69] resize-none focus:outline-none focus:border-[#EF233C]/50"
        />

        <button
          type="submit"
          disabled={streaming}
          className="p-2.5 rounded-xl bg-fiery text-white disabled:opacity-50 shrink-0"
          title="Send to Meet Master AI"
          aria-label="Send to Meet Master AI"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </aside>
  );
}
