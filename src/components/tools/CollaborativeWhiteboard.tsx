"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { jsPDF } from "jspdf";
import type {
  Point2D,
  WhiteboardBackground,
  WhiteboardPage,
  WhiteboardStroke,
  WhiteboardTool,
} from "@/types/socket";
import {
  Pen,
  Highlighter,
  Eraser,
  Minus,
  ArrowUpRight,
  Square,
  Circle,
  Type,
  Undo2,
  Redo2,
  Trash2,
  Download,
  Plus,
  X,
} from "lucide-react";

interface CollaborativeWhiteboardProps {
  roomCode: string;
  roomTitle: string;
  pages: WhiteboardPage[];
  strokes: WhiteboardStroke[];
  background: WhiteboardBackground;
  selfMateId: string;
  onEmitStroke: (stroke: WhiteboardStroke) => void;
  onUndo: (pageId: string) => void;
  onRedo: (pageId: string) => void;
  onClearPage: (pageId: string) => void;
  onAddPage: () => void;
  onDeletePage: (pageId: string) => void;
  onChangeBg: (bg: WhiteboardBackground) => void;
  onAskAiWithBoard: (base64Png: string) => void;
  onClose: () => void;
}

const LOGICAL_W = 1280;
const LOGICAL_H = 720;
const PDF_FOOTER_H = 28;

const PALETTE = [
  "#F5F5F7",
  "#EF233C",
  "#FACC15",
  "#FF4518",
  "#A1A1AA",
  "#52525B",
  "#09090B",
];

function drawBackground(
  ctx: CanvasRenderingContext2D,
  bg: WhiteboardBackground
): void {
  const isLight = bg === "white" || bg === "math-grid" || bg === "dot-grid";
  ctx.fillStyle = bg === "chalkboard" ? "#0D0D10" : "#FFFFFF";
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  if (bg === "math-grid") {
    ctx.strokeStyle = "rgba(239, 35, 60, 0.13)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= LOGICAL_W; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, LOGICAL_H);
      ctx.stroke();
    }
    for (let y = 0; y <= LOGICAL_H; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(LOGICAL_W, y);
      ctx.stroke();
    }
  } else if (bg === "dot-grid") {
    ctx.fillStyle = isLight ? "rgba(82, 82, 91, 0.35)" : "rgba(158, 158, 169, 0.25)";
    for (let x = 24; x < LOGICAL_W; x += 28) {
      for (let y = 24; y < LOGICAL_H; y += 28) {
        ctx.beginPath();
        ctx.arc(x, y, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function renderStroke(
  ctx: CanvasRenderingContext2D,
  stroke: WhiteboardStroke,
  bg: WhiteboardBackground
): void {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (stroke.tool === "eraser") {
    ctx.strokeStyle = bg === "chalkboard" ? "#0D0D10" : "#FFFFFF";
    ctx.lineWidth = stroke.width * 3.5;
  } else if (stroke.tool === "highlighter") {
    ctx.globalAlpha = 0.32;
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width * 3.5;
  } else {
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    ctx.lineWidth = stroke.width;
  }

  if (
    (stroke.tool === "pen" ||
      stroke.tool === "highlighter" ||
      stroke.tool === "eraser") &&
    stroke.points &&
    stroke.points.length > 0
  ) {
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    }
    if (stroke.points.length === 1) {
      ctx.lineTo(stroke.points[0].x + 0.1, stroke.points[0].y + 0.1);
    }
    ctx.stroke();
  } else if (stroke.tool === "line" && stroke.start && stroke.end) {
    ctx.beginPath();
    ctx.moveTo(stroke.start.x, stroke.start.y);
    ctx.lineTo(stroke.end.x, stroke.end.y);
    ctx.stroke();
  } else if (stroke.tool === "arrow" && stroke.start && stroke.end) {
    const { start, end } = stroke;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();

    const angle = Math.atan2(end.y - start.y, end.x - start.x);
    const headLen = Math.max(12, stroke.width * 3.5);
    ctx.beginPath();
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(
      end.x - headLen * Math.cos(angle - Math.PI / 6),
      end.y - headLen * Math.sin(angle - Math.PI / 6)
    );
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(
      end.x - headLen * Math.cos(angle + Math.PI / 6),
      end.y - headLen * Math.sin(angle + Math.PI / 6)
    );
    ctx.stroke();
  } else if (stroke.tool === "rect" && stroke.start && stroke.end) {
    ctx.strokeRect(
      stroke.start.x,
      stroke.start.y,
      stroke.end.x - stroke.start.x,
      stroke.end.y - stroke.start.y
    );
  } else if (stroke.tool === "circle" && stroke.start && stroke.end) {
    const rx = (stroke.end.x - stroke.start.x) / 2;
    const ry = (stroke.end.y - stroke.start.y) / 2;
    const cx = stroke.start.x + rx;
    const cy = stroke.start.y + ry;
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (stroke.tool === "text" && stroke.start && stroke.text) {
    ctx.font = `600 ${Math.max(16, stroke.width * 4)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(stroke.text, stroke.start.x, stroke.start.y);
  }

  ctx.restore();
}

interface WhiteboardPageCanvasProps {
  page: WhiteboardPage;
  index: number;
  totalPages: number;
  isActive: boolean;
  pageStrokes: WhiteboardStroke[];
  background: WhiteboardBackground;
  tool: WhiteboardTool;
  color: string;
  width: number;
  selfMateId: string;
  registerCanvas: (pageId: string, el: HTMLCanvasElement | null) => void;
  onActivatePage: (pageId: string) => void;
  onEmitStroke: (stroke: WhiteboardStroke) => void;
  onClearPage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
}

function WhiteboardPageCanvas({
  page,
  index,
  totalPages,
  isActive,
  pageStrokes,
  background,
  tool,
  color,
  width,
  selfMateId,
  registerCanvas,
  onActivatePage,
  onEmitStroke,
  onClearPage,
  onDeletePage,
}: WhiteboardPageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [draftStroke, setDraftStroke] = useState<WhiteboardStroke | null>(null);
  const isDrawingRef = useRef(false);

  const setRefs = useCallback(
    (el: HTMLCanvasElement | null) => {
      canvasRef.current = el;
      registerCanvas(page.id, el);
    },
    [page.id, registerCanvas]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;

    drawBackground(ctx, background);
    for (const s of pageStrokes) {
      renderStroke(ctx, s, background);
    }
    if (draftStroke) {
      renderStroke(ctx, draftStroke, background);
    }
  }, [pageStrokes, draftStroke, background]);

  const toLogicalPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point2D => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * LOGICAL_W,
      y: ((e.clientY - rect.top) / rect.height) * LOGICAL_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    onActivatePage(page.id);
    const pt = toLogicalPoint(e);

    if (tool === "text") {
      const text = window.prompt("Enter annotation text:");
      if (text && text.trim()) {
        onEmitStroke({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          pageId: page.id,
          tool: "text",
          color,
          width,
          start: pt,
          text: text.trim(),
          authorMateId: selfMateId,
        });
      }
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;

    const base: WhiteboardStroke = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      pageId: page.id,
      tool,
      color,
      width,
      authorMateId: selfMateId,
    };

    if (tool === "pen" || tool === "highlighter" || tool === "eraser") {
      base.points = [pt];
    } else {
      base.start = pt;
      base.end = pt;
    }
    setDraftStroke(base);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !draftStroke) return;
    const pt = toLogicalPoint(e);

    if (
      draftStroke.tool === "pen" ||
      draftStroke.tool === "highlighter" ||
      draftStroke.tool === "eraser"
    ) {
      setDraftStroke({
        ...draftStroke,
        points: [...(draftStroke.points ?? []), pt],
      });
    } else {
      setDraftStroke({
        ...draftStroke,
        end: pt,
      });
    }
  };

  const finishStroke = () => {
    if (!isDrawingRef.current || !draftStroke) return;
    isDrawingRef.current = false;
    onEmitStroke(draftStroke);
    setDraftStroke(null);
  };

  return (
    <div className="w-full max-w-5xl mx-auto space-y-2">
      {/* Page Header Strip */}
      <div className="flex items-center justify-between px-1">
        <button
          type="button"
          onClick={() => onActivatePage(page.id)}
          className="inline-flex items-center gap-2.5 text-left"
        >
          <span className="font-mono text-[11px] font-semibold tracking-wider text-[#F5F5F7]">
            PAGE {String(index + 1).padStart(2, "0")}
          </span>
          <span className="font-mono text-[10px] text-[#5E5E69]">
            {pageStrokes.length} {pageStrokes.length === 1 ? "stroke" : "strokes"}
          </span>
          {isActive && (
            <span className="px-1.5 py-0.5 rounded bg-[#EF233C]/15 border border-[#EF233C]/40 font-mono text-[9px] uppercase tracking-wider text-[#EF233C]">
              Active
            </span>
          )}
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onClearPage(page.id)}
            className="px-2.5 py-1 rounded-lg bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.08] font-mono text-[10px] text-[#9E9EA9] hover:text-[#F5F5F7] transition-colors"
            title={`Clear Page ${index + 1}`}
          >
            Clear
          </button>
          <button
            type="button"
            disabled={totalPages <= 1}
            onClick={() => onDeletePage(page.id)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.08] text-[10px] font-mono text-[#9E9EA9] hover:text-[#EF233C] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
            title={
              totalPages <= 1
                ? "Cannot delete the last remaining page"
                : `Delete Page ${index + 1}`
            }
            aria-label={`Delete Page ${index + 1}`}
          >
            <Trash2 className="w-3 h-3" />
            <span className="hidden sm:inline">Delete</span>
          </button>
        </div>
      </div>

      {/* Canvas Sheet */}
      <div
        className={`rounded-xl overflow-hidden transition-colors border ${isActive
          ? "border-[#EF233C]/45 shadow-ember-rim"
          : "border-white/[0.08]"
          }`}
      >
        <canvas
          ref={setRefs}
          width={LOGICAL_W}
          height={LOGICAL_H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="w-full h-auto block aspect-video cursor-crosshair touch-none"
        />
      </div>
    </div>
  );
}

export function CollaborativeWhiteboard({
  roomCode,
  roomTitle,
  pages,
  strokes,
  background,
  selfMateId,
  onEmitStroke,
  onUndo,
  onRedo,
  onClearPage,
  onAddPage,
  onDeletePage,
  onChangeBg,
  onAskAiWithBoard,
  onClose,
}: CollaborativeWhiteboardProps) {
  const [tool, setTool] = useState<WhiteboardTool>("pen");
  const [color, setColor] = useState("#F5F5F7");
  const [width, setWidth] = useState(3);
  const [activePageId, setActivePageId] = useState(pages[0]?.id || "page-1");

  const canvasMapRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const prevPageCountRef = useRef(pages.length);

  // Ensure activePageId stays valid when pages are added/deleted
  useEffect(() => {
    if (!pages.some((p) => p.id === activePageId)) {
      setActivePageId(pages[pages.length - 1]?.id || "page-1");
    }
    if (pages.length > prevPageCountRef.current) {
      const newest = pages[pages.length - 1];
      if (newest) {
        setActivePageId(newest.id);
        setTimeout(() => {
          const el = scrollContainerRef.current;
          if (el) {
            el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
          }
        }, 60);
      }
    }
    prevPageCountRef.current = pages.length;
  }, [pages, activePageId]);

  const registerCanvas = useCallback(
    (pageId: string, el: HTMLCanvasElement | null) => {
      if (el) canvasMapRef.current.set(pageId, el);
      else canvasMapRef.current.delete(pageId);
    },
    []
  );

  const strokesByPage = useMemo(() => {
    const map = new Map<string, WhiteboardStroke[]>();
    for (const p of pages) map.set(p.id, []);
    const fallbackPageId = pages[0]?.id || "page-1";
    for (const s of strokes) {
      const pid = s.pageId && map.has(s.pageId) ? s.pageId : fallbackPageId;
      map.get(pid)?.push(s);
    }
    return map;
  }, [pages, strokes]);

  const activePageIndex = Math.max(
    0,
    pages.findIndex((p) => p.id === activePageId)
  );

  /**
   * High-DPI 2x Multi-Page Composite PDF Export:
   * Renders every whiteboard page with its active background, vector strokes,
   * and Meet-O-Mania footer bar into a crisp landscape PDF.
   */
  const handleDownloadPdf = () => {
    const scale = 2;
    const totalLogicalH = LOGICAL_H + PDF_FOOTER_H;
    const offscreen = document.createElement("canvas");
    offscreen.width = LOGICAL_W * scale;
    offscreen.height = totalLogicalH * scale;
    const ctx = offscreen.getContext("2d");
    if (!ctx) return;

    const now = new Date();
    const dateLabel = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes()
    ).padStart(2, "0")}`;
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
      now.getDate()
    ).padStart(2, "0")}-${String(now.getHours()).padStart(2, "0")}${String(
      now.getMinutes()
    ).padStart(2, "0")}`;

    const pdf = new jsPDF({
      orientation: "landscape",
      unit: "px",
      format: [LOGICAL_W, totalLogicalH],
      hotfixes: ["px_scaling"],
    });

    pages.forEach((page, idx) => {
      if (idx > 0) {
        pdf.addPage([LOGICAL_W, totalLogicalH], "landscape");
      }

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, offscreen.width, offscreen.height);
      ctx.scale(scale, scale);

      // 1. Paint opaque background & strokes for this page
      drawBackground(ctx, background);
      const pageStrokes = strokesByPage.get(page.id) ?? [];
      for (const s of pageStrokes) {
        renderStroke(ctx, s, background);
      }

      // 2. Paint footer bar
      const isDarkBoard = background === "chalkboard";
      ctx.fillStyle = isDarkBoard ? "#070709" : "#F4F4F5";
      ctx.fillRect(0, LOGICAL_H, LOGICAL_W, PDF_FOOTER_H);

      ctx.strokeStyle = isDarkBoard ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.12)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, LOGICAL_H + 0.5);
      ctx.lineTo(LOGICAL_W, LOGICAL_H + 0.5);
      ctx.stroke();

      ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textBaseline = "middle";
      const midY = LOGICAL_H + PDF_FOOTER_H / 2;

      let cursorX = 16;
      ctx.fillStyle = isDarkBoard ? "#EF233C" : "#DC2626";
      ctx.fillText("Meet", cursorX, midY);
      cursorX += ctx.measureText("Meet").width;
      ctx.fillStyle = isDarkBoard ? "#F5F5F7" : "#09090B";
      ctx.fillText("-O-", cursorX, midY);
      cursorX += ctx.measureText("-O-").width;
      ctx.fillStyle = isDarkBoard ? "#FACC15" : "#B45309";
      ctx.fillText("Mania", cursorX, midY);
      cursorX += ctx.measureText("Mania").width + 12;

      ctx.font = '500 10.5px "JetBrains Mono", monospace';
      ctx.fillStyle = isDarkBoard ? "#9E9EA9" : "#52525B";
      ctx.fillText(
        `•  ${roomTitle || "Study Session"}  (${roomCode})  •  Page ${idx + 1} of ${pages.length}`,
        cursorX,
        midY
      );

      const rightText = `Exported ${dateLabel}`;
      const rightW = ctx.measureText(rightText).width;
      ctx.fillText(rightText, LOGICAL_W - rightW - 16, midY);

      ctx.restore();

      const compositeDataUrl = offscreen.toDataURL("image/png");
      pdf.addImage(compositeDataUrl, "PNG", 0, 0, LOGICAL_W, totalLogicalH, undefined, "FAST");
    });

    pdf.save(`meet-o-mania-whiteboard-${roomCode}-${stamp}.pdf`);
  };

  // Preserve internal PNG snapshot of active page for Gemini 4 Hydrogen vision
  const handleAskAi = () => {
    const activeCanvas =
      canvasMapRef.current.get(activePageId) ??
      canvasMapRef.current.values().next().value;
    if (!activeCanvas) return;
    const dataUrl = activeCanvas.toDataURL("image/png");
    onAskAiWithBoard(dataUrl);
  };

  const tools: {
    id: WhiteboardTool;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
  }[] = [
      { id: "pen", icon: Pen, label: "Pen" },
      { id: "highlighter", icon: Highlighter, label: "Highlighter" },
      { id: "eraser", icon: Eraser, label: "Eraser" },
      { id: "line", icon: Minus, label: "Line" },
      { id: "arrow", icon: ArrowUpRight, label: "Arrow" },
      { id: "rect", icon: Square, label: "Rectangle" },
      { id: "circle", icon: Circle, label: "Circle" },
      { id: "text", icon: Type, label: "Text" },
    ];

  return (
    <div className="w-full h-full flex flex-col bg-[#0E0E11] rounded-xl overflow-hidden border border-white/[0.08]">
      {/* Functional Toolbar */}
      <div className="px-3 py-2.5 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2 bg-[#141418]">
        <div className="flex flex-wrap items-center gap-1">
          {tools.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTool(t.id)}
                className={`p-2 rounded-lg text-xs transition-colors ${tool === t.id
                  ? "bg-[#EF233C] text-white"
                  : "text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21]"
                  }`}
                title={t.label}
                aria-label={t.label}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}

          <div className="w-px h-5 bg-white/[0.08] mx-1" />

          <div className="flex items-center gap-1.5">
            {PALETTE.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                style={{ backgroundColor: c }}
                className={`w-4 h-4 rounded-full border transition-transform ${color === c ? "border-[#FACC15] scale-125" : "border-white/[0.2]"
                  }`}
                title={`Ink ${c}`}
                aria-label={`Select color ${c}`}
              />
            ))}
          </div>

          <div className="w-px h-5 bg-white/[0.08] mx-1" />

          <input
            type="range"
            min={2}
            max={12}
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
            className="w-16 accent-[#EF233C]"
            title={`Stroke width: ${width}px`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="px-2 py-1 rounded-lg bg-[#0E0E11] border border-white/[0.08] font-mono text-[10px] text-[#9E9EA9]">
            PG {activePageIndex + 1}/{pages.length}
          </span>

          <button
            type="button"
            onClick={onAddPage}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1B1B21] hover:bg-[#24242C] border border-white/[0.1] text-xs font-medium text-[#F5F5F7] transition-colors"
            title="Add Whiteboard Page"
          >
            <Plus className="w-3.5 h-3.5 text-[#FACC15]" />
            <span>Page</span>
          </button>

          <select
            value={background}
            onChange={(e) => onChangeBg(e.target.value as WhiteboardBackground)}
            className="px-2.5 py-1.5 rounded-lg bg-[#0E0E11] border border-white/[0.08] text-xs text-[#F5F5F7] focus:outline-none"
          >
            <option value="chalkboard">Matte Charcoal</option>
            <option value="white">Clean White</option>
            <option value="math-grid">Math Grid</option>
            <option value="dot-grid">Dot Grid</option>
          </select>

          <button
            onClick={() => onUndo(activePageId)}
            className="p-2 rounded-lg text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21]"
            title="Undo on Active Page"
            aria-label="Undo"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => onRedo(activePageId)}
            className="p-2 rounded-lg text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21]"
            title="Redo on Active Page"
            aria-label="Redo"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1B1B21] hover:bg-[#24242C] border border-white/[0.1] text-xs font-medium text-[#FACC15] transition-colors"
            title="Download PDF"
            aria-label="Download PDF"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="font-mono text-[11px]">PDF</span>
          </button>

          <button
            onClick={handleAskAi}
            className="px-3 py-1.5 rounded-lg bg-fiery text-xs font-semibold text-white transition-all"
          >
            Analyze Board with Meet Master
          </button>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21]"
            title="Close Whiteboard"
            aria-label="Close Whiteboard"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Vertical Multi-Page Canvas Stack */}
      <div
        ref={scrollContainerRef}
        className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-6 bg-[#070709]"
      >
        {pages.map((page, idx) => (
          <WhiteboardPageCanvas
            key={page.id}
            page={page}
            index={idx}
            totalPages={pages.length}
            isActive={page.id === activePageId}
            pageStrokes={strokesByPage.get(page.id) ?? []}
            background={background}
            tool={tool}
            color={color}
            width={width}
            selfMateId={selfMateId}
            registerCanvas={registerCanvas}
            onActivatePage={setActivePageId}
            onEmitStroke={onEmitStroke}
            onClearPage={onClearPage}
            onDeletePage={onDeletePage}
          />
        ))}

        {/* Bottom Scroll Action: Add Next Page */}
        <div className="w-full max-w-5xl mx-auto pb-4">
          <button
            type="button"
            onClick={onAddPage}
            className="w-full py-4 rounded-xl border border-dashed border-white/[0.14] hover:border-[#FACC15]/50 bg-[#0E0E11] hover:bg-[#141418] text-xs font-medium text-[#9E9EA9] hover:text-[#F5F5F7] inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4 text-[#FACC15]" />
            <span>Add Page {pages.length + 1}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
