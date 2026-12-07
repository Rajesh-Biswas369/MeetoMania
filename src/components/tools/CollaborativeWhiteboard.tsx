"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { jsPDF } from "jspdf";
import type {
  Point2D,
  WhiteboardBackground,
  WhiteboardLiveUpdate,
  WhiteboardPage,
  WhiteboardStroke,
  WhiteboardTextStyle,
  WhiteboardTool,
  WhiteboardWriteRequest,
} from "@/types/socket";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowUpRight,
  Bold,
  Check,
  Circle,
  Copy,
  Download,
  Eraser,
  GripHorizontal,
  Hand,
  Highlighter,
  Italic,
  List,
  Lock,
  Maximize2,
  Minimize2,
  Minus,
  Pen,
  Plus,
  Redo2,
  ShieldCheck,
  Square,
  Strikethrough,
  Trash2,
  Type,
  Underline,
  Undo2,
  UserCheck,
  UserX,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

type LocalWhiteboardTool = WhiteboardTool | "hand";

interface CollaborativeWhiteboardProps {
  roomCode: string;
  roomTitle: string;
  pages: WhiteboardPage[];
  syncedActivePageId: string;
  strokes: WhiteboardStroke[];
  liveStrokes: WhiteboardStroke[];
  background: WhiteboardBackground;
  selfMateId: string;
  hostMateId: string;
  isHost: boolean;
  canWrite: boolean;
  hasPendingRequest: boolean;
  peers: { name: string; mateId: string }[];
  writers: string[];
  writeRequests: WhiteboardWriteRequest[];
  onFocusPage: (pageId: string) => void;
  onEmitLiveStroke: (live: WhiteboardLiveUpdate) => void;
  onEmitStroke: (stroke: WhiteboardStroke) => void;
  onUpdateStroke: (stroke: WhiteboardStroke) => void;
  onDeleteStroke: (strokeId: string) => void;
  onUndo: (pageId: string) => void;
  onRedo: (pageId: string) => void;
  onClearPage: (pageId: string) => void;
  onAddPage: () => void;
  onDeletePage: (pageId: string) => void;
  onChangeBg: (bg: WhiteboardBackground) => void;
  onRequestWrite: () => void;
  onCancelWriteRequest: () => void;
  onGrantWrite: (targetMateId: string) => void;
  onRevokeWrite: (targetMateId: string) => void;
  onRevokeAllWrite: () => void;
  onAskAiWithBoard: (base64Png: string) => void;
  isEnlarged: boolean;
  onToggleEnlarge: () => void;
  onClose: () => void;
}

const LOGICAL_W = 1280;
const LOGICAL_H = 720;
const PDF_FOOTER_H = 28;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;

const PALETTE = [
  "#F5F5F7",
  "#EF233C",
  "#FACC15",
  "#FF4518",
  "#A1A1AA",
  "#52525B",
  "#09090B",
];

const TEXT_COLOR_SWATCHES = [
  "#F5F5F7",
  "#09090B",
  "#EF233C",
  "#FACC15",
  "#38BDF8",
  "#4ADE80",
];

const HIGHLIGHT_SWATCHES = [
  { label: "None", value: "" },
  { label: "Gold", value: "rgba(250, 204, 21, 0.34)" },
  { label: "Red", value: "rgba(239, 35, 60, 0.3)" },
  { label: "Sky", value: "rgba(56, 189, 248, 0.28)" },
  { label: "Green", value: "rgba(74, 222, 128, 0.28)" },
];

const FONT_SIZES = [14, 18, 22, 28, 36, 48];

const FONT_STACK_CSS: Record<"sans" | "serif" | "mono", string> = {
  sans: '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
};

function getNormalizedTextStyle(stroke: WhiteboardStroke): Required<WhiteboardTextStyle> {
  const ts = stroke.textStyle;
  return {
    fontFamily: ts?.fontFamily ?? "sans",
    fontSize: ts?.fontSize ?? Math.max(16, Math.min(48, Math.round(stroke.width * 5))),
    bold: ts?.bold ?? false,
    italic: ts?.italic ?? false,
    underline: ts?.underline ?? false,
    strikethrough: ts?.strikethrough ?? false,
    highlightColor: ts?.highlightColor ?? "",
    align: ts?.align ?? "left",
    bulletList: ts?.bulletList ?? false,
    boxWidth: ts?.boxWidth ?? 340,
  };
}

function buildCanvasFont(style: Required<WhiteboardTextStyle>): string {
  const fontStyle = style.italic ? "italic" : "normal";
  const fontWeight = style.bold ? "700" : "400";
  const family = FONT_STACK_CSS[style.fontFamily] || FONT_STACK_CSS.sans;
  return `${fontStyle} ${fontWeight} ${style.fontSize}px ${family}`;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  rawText: string,
  maxTextWidth: number,
  bulletList: boolean
): string[] {
  const paragraphs = rawText.split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    const prefixed = bulletList ? `• ${para}` : para;
    if (!prefixed) {
      lines.push("");
      continue;
    }

    const words = prefixed.split(/(\s+)/);
    let currentLine = "";

    for (const token of words) {
      if (!token) continue;
      const testLine = currentLine + token;
      if (ctx.measureText(testLine).width <= maxTextWidth || currentLine === "") {
        if (ctx.measureText(testLine).width <= maxTextWidth) {
          currentLine = testLine;
        } else {
          // Break ultra-long word across width cleanly
          for (const ch of token) {
            if (ctx.measureText(currentLine + ch).width > maxTextWidth && currentLine !== "") {
              lines.push(currentLine);
              currentLine = ch;
            } else {
              currentLine += ch;
            }
          }
        }
      } else {
        lines.push(currentLine.trimEnd());
        currentLine = token.trimStart();
      }
    }

    if (currentLine !== "" || paragraphs.length === 1) {
      lines.push(currentLine);
    }
  }

  return lines.length > 0 ? lines : [""];
}

function renderTextAnnotation(
  ctx: CanvasRenderingContext2D,
  stroke: WhiteboardStroke
): void {
  if (!stroke.start || !stroke.text) return;
  const style = getNormalizedTextStyle(stroke);
  const paddingX = 6;
  const paddingY = 4;
  const lineHeight = style.fontSize * 1.35;
  const innerWidth = Math.max(40, style.boxWidth - paddingX * 2);

  ctx.save();
  ctx.font = buildCanvasFont(style);
  ctx.textBaseline = "top";
  ctx.textAlign = style.align;

  const lines = wrapTextLines(ctx, stroke.text, innerWidth, style.bulletList);
  const totalHeight = lines.length * lineHeight + paddingY * 2;

  if (style.highlightColor) {
    ctx.fillStyle = style.highlightColor;
    ctx.fillRect(stroke.start.x, stroke.start.y, style.boxWidth, totalHeight);
  }

  const drawX =
    style.align === "left"
      ? stroke.start.x + paddingX
      : style.align === "center"
      ? stroke.start.x + style.boxWidth / 2
      : stroke.start.x + style.boxWidth - paddingX;

  ctx.fillStyle = stroke.color;
  ctx.strokeStyle = stroke.color;
  ctx.lineWidth = Math.max(1.2, style.fontSize * 0.065);

  lines.forEach((line, idx) => {
    const y = stroke.start!.y + paddingY + idx * lineHeight;
    ctx.fillText(line, drawX, y);

    if ((style.underline || style.strikethrough) && line.length > 0) {
      const textWidth = ctx.measureText(line).width;
      const lineStartX =
        style.align === "left"
          ? drawX
          : style.align === "center"
          ? drawX - textWidth / 2
          : drawX - textWidth;

      if (style.underline) {
        const uy = y + style.fontSize * 1.04;
        ctx.beginPath();
        ctx.moveTo(lineStartX, uy);
        ctx.lineTo(lineStartX + textWidth, uy);
        ctx.stroke();
      }
      if (style.strikethrough) {
        const sy = y + style.fontSize * 0.56;
        ctx.beginPath();
        ctx.moveTo(lineStartX, sy);
        ctx.lineTo(lineStartX + textWidth, sy);
        ctx.stroke();
      }
    }
  });

  ctx.restore();
}

function measureTextAnnotationBounds(
  ctx: CanvasRenderingContext2D,
  stroke: WhiteboardStroke
): { x: number; y: number; width: number; height: number } | null {
  if (!stroke.start || !stroke.text) return null;
  const style = getNormalizedTextStyle(stroke);
  const paddingX = 6;
  const paddingY = 4;
  const lineHeight = style.fontSize * 1.35;
  ctx.save();
  ctx.font = buildCanvasFont(style);
  const lines = wrapTextLines(
    ctx,
    stroke.text,
    Math.max(40, style.boxWidth - paddingX * 2),
    style.bulletList
  );
  ctx.restore();
  return {
    x: stroke.start.x,
    y: stroke.start.y,
    width: style.boxWidth,
    height: Math.max(style.fontSize * 1.6, lines.length * lineHeight + paddingY * 2),
  };
}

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
  if (stroke.tool === "text") {
    renderTextAnnotation(ctx, stroke);
    return;
  }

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
  }

  ctx.restore();
}

interface EditingAnnotationState {
  stroke: WhiteboardStroke;
  isNew: boolean;
}

interface WhiteboardPageCanvasProps {
  page: WhiteboardPage;
  index: number;
  totalPages: number;
  isActive: boolean;
  canWrite: boolean;
  pageStrokes: WhiteboardStroke[];
  livePageStrokes: WhiteboardStroke[];
  background: WhiteboardBackground;
  tool: LocalWhiteboardTool;
  color: string;
  width: number;
  selfMateId: string;
  isPanning: boolean;
  registerCanvas: (pageId: string, el: HTMLCanvasElement | null) => void;
  registerPageElement: (pageId: string, el: HTMLDivElement | null) => void;
  onActivatePage: (pageId: string) => void;
  onPanPointerDown: (e: React.PointerEvent<HTMLElement>) => void;
  onEmitLiveStroke: (live: WhiteboardLiveUpdate) => void;
  onEmitStroke: (stroke: WhiteboardStroke) => void;
  onUpdateStroke: (stroke: WhiteboardStroke) => void;
  onDeleteStroke: (strokeId: string) => void;
  onClearPage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
}

function WhiteboardPageCanvas({
  page,
  index,
  totalPages,
  isActive,
  canWrite,
  pageStrokes,
  livePageStrokes,
  background,
  tool,
  color,
  width,
  selfMateId,
  isPanning,
  registerCanvas,
  registerPageElement,
  onActivatePage,
  onPanPointerDown,
  onEmitLiveStroke,
  onEmitStroke,
  onUpdateStroke,
  onDeleteStroke,
  onClearPage,
  onDeletePage,
}: WhiteboardPageCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const editorContainerRef = useRef<HTMLDivElement | null>(null);
  const [draftStroke, setDraftStroke] = useState<WhiteboardStroke | null>(null);
  const [editing, setEditing] = useState<EditingAnnotationState | null>(null);
  const editingRef = useRef<EditingAnnotationState | null>(null);
  const hadUnderlyingStrokeRef = useRef(false);
  const [displayScale, setDisplayScale] = useState(1);
  const isDrawingRef = useRef(false);
  const draftStrokeRef = useRef<WhiteboardStroke | null>(null);
  const unsentPointsRef = useRef<Point2D[]>([]);
  const latestShapeEndRef = useRef<Point2D | null>(null);
  const liveRafRef = useRef<number | null>(null);
  const dragModeRef = useRef<
    | { kind: "move"; startClientX: number; startClientY: number; origX: number; origY: number }
    | { kind: "resize"; startClientX: number; origW: number }
    | null
  >(null);
  const syncTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setRefs = useCallback(
    (el: HTMLCanvasElement | null) => {
      canvasRef.current = el;
      registerCanvas(page.id, el);
    },
    [page.id, registerCanvas]
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        setDisplayScale(rect.width / LOGICAL_W);
      }
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const setEditingState = useCallback((next: EditingAnnotationState | null) => {
    editingRef.current = next;
    hadUnderlyingStrokeRef.current = false;
    setEditing(next);
  }, []);

  // Cancel active editor only if an already-persisted underlying stroke was deleted/cleared remotely
  useEffect(() => {
    if (!editing || editing.isNew) {
      hadUnderlyingStrokeRef.current = false;
      return;
    }
    const stillExists = pageStrokes.some((s) => s.id === editing.stroke.id);
    if (stillExists) {
      hadUnderlyingStrokeRef.current = true;
    } else if (hadUnderlyingStrokeRef.current) {
      setEditingState(null);
    }
  }, [pageStrokes, editing, setEditingState]);

  // Immediately cancel active drawing or text editing if host revokes permission
  useEffect(() => {
    if (canWrite) return;
    if (syncTimeoutRef.current) {
      clearTimeout(syncTimeoutRef.current);
      syncTimeoutRef.current = null;
    }
    if (liveRafRef.current !== null) {
      cancelAnimationFrame(liveRafRef.current);
      liveRafRef.current = null;
    }
    unsentPointsRef.current = [];
    latestShapeEndRef.current = null;
    dragModeRef.current = null;
    isDrawingRef.current = false;
    draftStrokeRef.current = null;
    setDraftStroke(null);
    setEditingState(null);
  }, [canWrite, setEditingState]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;

    drawBackground(ctx, background);
    for (const s of pageStrokes) {
      if (editing && s.id === editing.stroke.id) continue;
      renderStroke(ctx, s, background);
    }
    for (const live of livePageStrokes) {
      if (draftStroke && live.id === draftStroke.id) continue;
      renderStroke(ctx, live, background);
    }
    if (draftStroke) {
      renderStroke(ctx, draftStroke, background);
    }
  }, [pageStrokes, livePageStrokes, draftStroke, background, editing]);

  // Focus and auto-size inline textarea when annotation editor opens/changes
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.max(28, ta.scrollHeight)}px`;
  }, [editing?.stroke.text, editing?.stroke.textStyle?.fontSize, editing?.stroke.textStyle?.boxWidth, displayScale]);

  useEffect(() => {
    if (editing) {
      setTimeout(() => {
        textareaRef.current?.focus();
      }, 0);
    }
  }, [editing?.stroke.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toLogicalPoint = (
    e: React.PointerEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>
  ): Point2D => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * LOGICAL_W,
      y: ((e.clientY - rect.top) / rect.height) * LOGICAL_H,
    };
  };

  const findTextAtPoint = (pt: Point2D): WhiteboardStroke | null => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return null;
    for (let i = pageStrokes.length - 1; i >= 0; i--) {
      const s = pageStrokes[i];
      if (s.tool !== "text") continue;
      const bounds = measureTextAnnotationBounds(ctx, s);
      if (
        bounds &&
        pt.x >= bounds.x - 8 &&
        pt.x <= bounds.x + bounds.width + 8 &&
        pt.y >= bounds.y - 8 &&
        pt.y <= bounds.y + bounds.height + 8
      ) {
        return s;
      }
    }
    return null;
  };

  const commitEditing = useCallback(
    (current: EditingAnnotationState | null) => {
      if (!current) return;
      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
        syncTimeoutRef.current = null;
      }
      const trimmed = current.stroke.text?.trimEnd() || "";
      if (!trimmed.trim()) {
        if (!current.isNew) {
          onDeleteStroke(current.stroke.id);
        }
        setEditingState(null);
        return;
      }
      const finalized: WhiteboardStroke = {
        ...current.stroke,
        text: trimmed,
      };
      if (current.isNew) {
        onEmitStroke(finalized);
      } else {
        onUpdateStroke(finalized);
      }
      setEditingState(null);
    },
    [onDeleteStroke, onEmitStroke, onUpdateStroke, setEditingState]
  );

  const scheduleLiveUpdate = (nextState: EditingAnnotationState) => {
    if (nextState.isNew || !canWrite) return;
    if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
    syncTimeoutRef.current = setTimeout(() => {
      onUpdateStroke(nextState.stroke);
    }, 35);
  };

  const updateEditingStroke = (
    updater: (prev: WhiteboardStroke) => WhiteboardStroke,
    syncImmediately = false
  ) => {
    const prev = editingRef.current;
    if (!canWrite || !prev) return;
    const nextStroke = updater(prev.stroke);
    let nextIsNew = prev.isNew;
    if (nextIsNew && nextStroke.text?.trim()) {
      nextIsNew = false;
      onEmitStroke(nextStroke);
    } else if (!nextIsNew) {
      if (syncImmediately) {
        onUpdateStroke(nextStroke);
      } else {
        scheduleLiveUpdate({ stroke: nextStroke, isNew: false });
      }
    }
    const nextState: EditingAnnotationState = { stroke: nextStroke, isNew: nextIsNew };
    editingRef.current = nextState;
    setEditing(nextState);
  };

  const updateTextStyle = (
    patch: Partial<WhiteboardTextStyle>,
    syncImmediately = true
  ) => {
    updateEditingStroke(
      (prev) => ({
        ...prev,
        textStyle: {
          ...getNormalizedTextStyle(prev),
          ...patch,
        },
      }),
      syncImmediately
    );
  };

  const openExistingText = (stroke: WhiteboardStroke) => {
    if (editingRef.current && editingRef.current.stroke.id !== stroke.id) {
      commitEditing(editingRef.current);
    }
    setEditingState({
      stroke: {
        ...stroke,
        textStyle: getNormalizedTextStyle(stroke),
      },
      isNew: false,
    });
  };

  const setWrapperRef = useCallback(
    (el: HTMLDivElement | null) => {
      registerPageElement(page.id, el);
    },
    [page.id, registerPageElement]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Cancel active drawing cleanly if a 2nd finger lands for pinch-zoom on mobile
    if (!e.isPrimary) {
      if (isDrawingRef.current) {
        isDrawingRef.current = false;
        if (liveRafRef.current !== null) {
          cancelAnimationFrame(liveRafRef.current);
          liveRafRef.current = null;
        }
        unsentPointsRef.current = [];
        latestShapeEndRef.current = null;
        const abandoned = draftStrokeRef.current;
        draftStrokeRef.current = null;
        setDraftStroke(null);
        if (abandoned) {
          onEmitLiveStroke({
            action: "end",
            strokeId: abandoned.id,
            pageId: page.id,
            authorMateId: selfMateId,
          });
        }
      }
      return;
    }

    if (!canWrite || tool === "hand") {
      onPanPointerDown(e);
      return;
    }

    onActivatePage(page.id);
    const pt = toLogicalPoint(e);

    if (editingRef.current) {
      commitEditing(editingRef.current);
      if (tool !== "text") return;
    }

    if (tool === "text") {
      const hit = findTextAtPoint(pt);
      if (hit) {
        openExistingText(hit);
        return;
      }

      const defaultColor =
        background === "chalkboard" && color === "#09090B"
          ? "#F5F5F7"
          : background !== "chalkboard" && color === "#F5F5F7"
          ? "#09090B"
          : color;

      const boxWidth = 340;
      const spawnX = Math.max(12, Math.min(LOGICAL_W - boxWidth - 12, pt.x));
      const spawnY = Math.max(12, Math.min(LOGICAL_H - 64, pt.y - 12));

      setEditingState({
        isNew: true,
        stroke: {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          pageId: page.id,
          tool: "text",
          color: defaultColor,
          width,
          start: { x: spawnX, y: spawnY },
          text: "",
          textStyle: {
            fontFamily: "sans",
            fontSize: 22,
            bold: false,
            italic: false,
            underline: false,
            strikethrough: false,
            highlightColor: "",
            align: "left",
            bulletList: false,
            boxWidth,
          },
          authorMateId: selfMateId,
        },
      });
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

    draftStrokeRef.current = base;
    unsentPointsRef.current = [];
    latestShapeEndRef.current = null;
    setDraftStroke(base);

    onEmitLiveStroke({
      action: "start",
      strokeId: base.id,
      pageId: page.id,
      authorMateId: selfMateId,
      tool: base.tool,
      color: base.color,
      width: base.width,
      points: base.points,
      start: base.start,
      end: base.end,
    });
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canWrite || tool === "hand") return;
    const pt = toLogicalPoint(e);
    const hit = findTextAtPoint(pt);
    if (hit) {
      onActivatePage(page.id);
      openExistingText(hit);
    }
  };

  const flushLiveDelta = useCallback(() => {
    liveRafRef.current = null;
    const current = draftStrokeRef.current;
    if (!current || !isDrawingRef.current) return;

    if (unsentPointsRef.current.length > 0) {
      const delta = unsentPointsRef.current;
      unsentPointsRef.current = [];
      onEmitLiveStroke({
        action: "append",
        strokeId: current.id,
        pageId: page.id,
        authorMateId: selfMateId,
        tool: current.tool,
        color: current.color,
        width: current.width,
        points: delta,
      });
    } else if (latestShapeEndRef.current) {
      const endPt = latestShapeEndRef.current;
      latestShapeEndRef.current = null;
      onEmitLiveStroke({
        action: "shape",
        strokeId: current.id,
        pageId: page.id,
        authorMateId: selfMateId,
        end: endPt,
      });
    }
  }, [onEmitLiveStroke, page.id, selfMateId]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const current = draftStrokeRef.current;
    if (!isDrawingRef.current || !current || !canWrite) return;
    const pt = toLogicalPoint(e);

    let next: WhiteboardStroke;
    if (
      current.tool === "pen" ||
      current.tool === "highlighter" ||
      current.tool === "eraser"
    ) {
      next = {
        ...current,
        points: [...(current.points ?? []), pt],
      };
      unsentPointsRef.current.push(pt);
    } else {
      next = {
        ...current,
        end: pt,
      };
      latestShapeEndRef.current = pt;
    }

    draftStrokeRef.current = next;
    setDraftStroke(next);

    if (liveRafRef.current === null) {
      liveRafRef.current = requestAnimationFrame(flushLiveDelta);
    }
  };

  const finishStroke = () => {
    const current = draftStrokeRef.current;
    if (!isDrawingRef.current || !current) return;
    isDrawingRef.current = false;

    if (liveRafRef.current !== null) {
      cancelAnimationFrame(liveRafRef.current);
      liveRafRef.current = null;
    }
    unsentPointsRef.current = [];
    latestShapeEndRef.current = null;

    if (canWrite) {
      onEmitStroke(current);
    } else {
      onEmitLiveStroke({
        action: "end",
        strokeId: current.id,
        pageId: page.id,
        authorMateId: selfMateId,
      });
    }

    draftStrokeRef.current = null;
    setDraftStroke(null);
  };

  // Drag-to-move and horizontal resize handlers for active inline text box
  useEffect(() => {
    const handleWindowMove = (e: PointerEvent) => {
      const mode = dragModeRef.current;
      if (!mode || !canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const scaleX = LOGICAL_W / Math.max(1, rect.width);
      const scaleY = LOGICAL_H / Math.max(1, rect.height);

      if (mode.kind === "move") {
        const dx = (e.clientX - mode.startClientX) * scaleX;
        const dy = (e.clientY - mode.startClientY) * scaleY;
        updateEditingStroke(
          (prev) => {
            const boxW = getNormalizedTextStyle(prev).boxWidth;
            return {
              ...prev,
              start: {
                x: Math.max(0, Math.min(LOGICAL_W - Math.min(boxW, 180), mode.origX + dx)),
                y: Math.max(0, Math.min(LOGICAL_H - 40, mode.origY + dy)),
              },
            };
          },
          false
        );
      } else if (mode.kind === "resize") {
        const dx = (e.clientX - mode.startClientX) * scaleX;
        updateEditingStroke(
          (prev) => ({
            ...prev,
            textStyle: {
              ...getNormalizedTextStyle(prev),
              boxWidth: Math.max(140, Math.min(LOGICAL_W - (prev.start?.x ?? 0) - 8, mode.origW + dx)),
            },
          }),
          false
        );
      }
    };

    const handleWindowUp = () => {
      if (!dragModeRef.current) return;
      dragModeRef.current = null;
      const prev = editingRef.current;
      if (prev && !prev.isNew) {
        onUpdateStroke(prev.stroke);
      }
    };

    window.addEventListener("pointermove", handleWindowMove);
    window.addEventListener("pointerup", handleWindowUp);
    return () => {
      window.removeEventListener("pointermove", handleWindowMove);
      window.removeEventListener("pointerup", handleWindowUp);
    };
  }, [onUpdateStroke]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeEditStyle = editing ? getNormalizedTextStyle(editing.stroke) : null;
  const activeStart = editing?.stroke.start ?? { x: 0, y: 0 };
  const toolbarBelow = activeStart.y < 145;

  const textOverlays = pageStrokes.filter((s) => s.tool === "text" && s.start && s.text);

  const effectiveTool: LocalWhiteboardTool = !canWrite ? "hand" : tool;
  const cursorClass =
    effectiveTool === "hand"
      ? isPanning
        ? "cursor-grabbing"
        : "cursor-grab"
      : effectiveTool === "text"
      ? "cursor-text"
      : "cursor-crosshair";
  const touchActionClass =
    effectiveTool === "hand" ? "touch-pan-x touch-pan-y" : "touch-none";
  const alignToolbarRight = activeStart.x > LOGICAL_W * 0.52;

  return (
    <div ref={setWrapperRef} className="w-full space-y-2">
      {/* Page Header Strip */}
      <div className="flex items-center justify-between px-1">
        {canWrite ? (
          <button
            type="button"
            onClick={() => onActivatePage(page.id)}
            className="inline-flex items-center gap-2.5 text-left"
          >
            <span className="font-mono text-[11px] font-semibold tracking-wider text-[#F5F5F7]">
              PAGE {String(index + 1).padStart(2, "0")}
            </span>
            <span className="font-mono text-[10px] text-[#5E5E69]">
              {pageStrokes.length} {pageStrokes.length === 1 ? "item" : "items"}
            </span>
            {isActive && (
              <span className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-[#EF233C]/15 border border-[#EF233C]/40 font-mono text-[9px] uppercase tracking-wider text-[#EF233C]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#EF233C]" />
                Active
              </span>
            )}
          </button>
        ) : (
          <div className="inline-flex items-center gap-2.5 text-left">
            <span className="font-mono text-[11px] font-semibold tracking-wider text-[#F5F5F7]">
              PAGE {String(index + 1).padStart(2, "0")}
            </span>
            <span className="font-mono text-[10px] text-[#5E5E69]">
              {pageStrokes.length} {pageStrokes.length === 1 ? "item" : "items"}
            </span>
            {isActive && (
              <span className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-[#EF233C]/15 border border-[#EF233C]/40 font-mono text-[9px] uppercase tracking-wider text-[#EF233C]">
                <span
                  className={`w-1.5 h-1.5 rounded-full bg-[#EF233C] ${
                    livePageStrokes.length > 0 ? "animate-ping" : ""
                  }`}
                />
                {livePageStrokes.length > 0 ? "Writing Live" : "Active"}
              </span>
            )}
          </div>
        )}

        {canWrite && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setEditingState(null);
                onClearPage(page.id);
              }}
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
        )}
      </div>

      {/* Canvas Sheet + Inline Rich-Text Layer */}
      <div
        ref={containerRef}
        className={`relative rounded-xl overflow-visible transition-colors border ${
          isActive ? "border-[#EF233C]/45 shadow-ember-rim" : "border-white/[0.08]"
        }`}
      >
        <div className="rounded-xl overflow-hidden">
          <canvas
            ref={setRefs}
            width={LOGICAL_W}
            height={LOGICAL_H}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            onDoubleClick={handleCanvasDoubleClick}
            className={`w-full h-auto block aspect-video select-none ${touchActionClass} ${cursorClass}`}
          />
        </div>

        {/* Clickable selection targets when Text tool is active & editable */}
        {canWrite &&
          tool === "text" &&
          textOverlays.map((st) => {
            if (editing?.stroke.id === st.id) return null;
            const style = getNormalizedTextStyle(st);
            return (
              <button
                key={st.id}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onActivatePage(page.id);
                  if (editing) commitEditing(editing);
                  openExistingText(st);
                }}
                style={{
                  left: `${((st.start?.x ?? 0) / LOGICAL_W) * 100}%`,
                  top: `${((st.start?.y ?? 0) / LOGICAL_H) * 100}%`,
                  width: `${(style.boxWidth / LOGICAL_W) * 100}%`,
                  minHeight: `${Math.max(28, style.fontSize * 1.6 * displayScale)}px`,
                }}
                className="absolute z-10 rounded border border-dashed border-transparent hover:border-[#FACC15]/60 bg-transparent transition-colors cursor-text text-left"
                title="Click to edit or format annotation"
                aria-label="Edit text annotation"
              />
            );
          })}

        {/* Active Inline Text Editor + Full Professional Formatting Toolbar */}
        {editing && activeEditStyle && (
          <div
            ref={editorContainerRef}
            style={{
              left: `${(activeStart.x / LOGICAL_W) * 100}%`,
              top: `${(activeStart.y / LOGICAL_H) * 100}%`,
              width: `${(activeEditStyle.boxWidth / LOGICAL_W) * 100}%`,
            }}
            className="absolute z-30"
          >
            {/* Floating Rich-Text Formatting Toolbar */}
            <div
              onMouseDown={(e) => {
                const target = e.target as HTMLElement;
                if (target.tagName !== "SELECT" && target.tagName !== "OPTION") {
                  e.preventDefault();
                }
              }}
              onPointerDown={(e) => e.stopPropagation()}
              style={{
                bottom: toolbarBelow ? "auto" : "calc(100% + 8px)",
                top: toolbarBelow ? "calc(100% + 8px)" : "auto",
                left: alignToolbarRight ? "auto" : 0,
                right: alignToolbarRight ? 0 : "auto",
              }}
              className="absolute z-40 w-max max-w-[min(calc(100vw-2rem),560px)] rounded-xl bg-[#141418]/95 backdrop-blur-md border border-white/[0.16] shadow-2xl p-1.5 flex flex-wrap items-center gap-1"
            >
              {/* Drag Grab Handle */}
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  dragModeRef.current = {
                    kind: "move",
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    origX: activeStart.x,
                    origY: activeStart.y,
                  };
                }}
                className="p-1.5 rounded-lg text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21] cursor-grab active:cursor-grabbing touch-none"
                title="Drag to move annotation"
              >
                <GripHorizontal className="w-3.5 h-3.5" />
              </div>

              {/* Font Type Dropdown */}
              <select
                value={activeEditStyle.fontFamily}
                onChange={(e) => {
                  updateTextStyle({
                    fontFamily: e.target.value as "sans" | "serif" | "mono",
                  });
                  setTimeout(() => textareaRef.current?.focus(), 0);
                }}
                onBlur={(e) => {
                  if (
                    editorContainerRef.current &&
                    e.relatedTarget instanceof Node &&
                    editorContainerRef.current.contains(e.relatedTarget)
                  ) {
                    return;
                  }
                  commitEditing(editing);
                }}
                className="px-2 py-1 rounded-lg bg-[#0E0E11] border border-white/[0.12] text-[11px] font-medium text-[#F5F5F7] focus:outline-none focus:border-[#FACC15]/60"
                title="Font type"
                aria-label="Font type"
              >
                <option value="sans">Sans</option>
                <option value="serif">Serif</option>
                <option value="mono">Mono</option>
              </select>

              {/* Font Size Dropdown */}
              <select
                value={activeEditStyle.fontSize}
                onChange={(e) => {
                  updateTextStyle({ fontSize: Number(e.target.value) });
                  setTimeout(() => textareaRef.current?.focus(), 0);
                }}
                onBlur={(e) => {
                  if (
                    editorContainerRef.current &&
                    e.relatedTarget instanceof Node &&
                    editorContainerRef.current.contains(e.relatedTarget)
                  ) {
                    return;
                  }
                  commitEditing(editing);
                }}
                className="px-2 py-1 rounded-lg bg-[#0E0E11] border border-white/[0.12] font-mono text-[11px] text-[#F5F5F7] focus:outline-none focus:border-[#FACC15]/60"
                title="Font size"
                aria-label="Font size"
              >
                {FONT_SIZES.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}px
                  </option>
                ))}
              </select>

              <div className="w-px h-4 bg-white/[0.1] mx-0.5" />

              {/* Bold / Italic / Underline / Strikethrough */}
              <button
                type="button"
                onClick={() => updateTextStyle({ bold: !activeEditStyle.bold })}
                className={`p-1.5 rounded-lg transition-colors ${
                  activeEditStyle.bold
                    ? "bg-[#EF233C] text-white"
                    : "text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21]"
                }`}
                title="Bold (Ctrl+B)"
                aria-label="Bold"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => updateTextStyle({ italic: !activeEditStyle.italic })}
                className={`p-1.5 rounded-lg transition-colors ${
                  activeEditStyle.italic
                    ? "bg-[#EF233C] text-white"
                    : "text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21]"
                }`}
                title="Italic (Ctrl+I)"
                aria-label="Italic"
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  updateTextStyle({ underline: !activeEditStyle.underline })
                }
                className={`p-1.5 rounded-lg transition-colors ${
                  activeEditStyle.underline
                    ? "bg-[#EF233C] text-white"
                    : "text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21]"
                }`}
                title="Underline (Ctrl+U)"
                aria-label="Underline"
              >
                <Underline className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  updateTextStyle({ strikethrough: !activeEditStyle.strikethrough })
                }
                className={`p-1.5 rounded-lg transition-colors ${
                  activeEditStyle.strikethrough
                    ? "bg-[#EF233C] text-white"
                    : "text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21]"
                }`}
                title="Strikethrough"
                aria-label="Strikethrough"
              >
                <Strikethrough className="w-3.5 h-3.5" />
              </button>

              <div className="w-px h-4 bg-white/[0.1] mx-0.5" />

              {/* Alignment & Bullet List */}
              <button
                type="button"
                onClick={() => updateTextStyle({ align: "left" })}
                className={`p-1.5 rounded-lg transition-colors ${
                  activeEditStyle.align === "left"
                    ? "bg-[#1B1B21] text-[#FACC15]"
                    : "text-[#9E9EA9] hover:text-[#F5F5F7]"
                }`}
                title="Align Left"
                aria-label="Align Left"
              >
                <AlignLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => updateTextStyle({ align: "center" })}
                className={`p-1.5 rounded-lg transition-colors ${
                  activeEditStyle.align === "center"
                    ? "bg-[#1B1B21] text-[#FACC15]"
                    : "text-[#9E9EA9] hover:text-[#F5F5F7]"
                }`}
                title="Align Center"
                aria-label="Align Center"
              >
                <AlignCenter className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => updateTextStyle({ align: "right" })}
                className={`p-1.5 rounded-lg transition-colors ${
                  activeEditStyle.align === "right"
                    ? "bg-[#1B1B21] text-[#FACC15]"
                    : "text-[#9E9EA9] hover:text-[#F5F5F7]"
                }`}
                title="Align Right"
                aria-label="Align Right"
              >
                <AlignRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  updateTextStyle({ bulletList: !activeEditStyle.bulletList })
                }
                className={`p-1.5 rounded-lg transition-colors ${
                  activeEditStyle.bulletList
                    ? "bg-[#1B1B21] text-[#FACC15]"
                    : "text-[#9E9EA9] hover:text-[#F5F5F7]"
                }`}
                title="Bullet List"
                aria-label="Bullet List"
              >
                <List className="w-3.5 h-3.5" />
              </button>

              <div className="w-px h-4 bg-white/[0.1] mx-0.5" />

              {/* Text Color Swatches */}
              <div className="flex items-center gap-1 px-0.5" title="Text color">
                {TEXT_COLOR_SWATCHES.map((tc) => (
                  <button
                    key={tc}
                    type="button"
                    onClick={() =>
                      updateEditingStroke((prev) => ({ ...prev, color: tc }), true)
                    }
                    style={{ backgroundColor: tc }}
                    className={`w-3.5 h-3.5 rounded-full border transition-transform ${
                      editing.stroke.color === tc
                        ? "border-[#FACC15] scale-125"
                        : "border-white/25"
                    }`}
                    aria-label={`Text color ${tc}`}
                  />
                ))}
              </div>

              <div className="w-px h-4 bg-white/[0.1] mx-0.5" />

              {/* Highlight Swatches */}
              <div className="flex items-center gap-1 px-0.5" title="Highlight color">
                {HIGHLIGHT_SWATCHES.map((hl) => (
                  <button
                    key={hl.label}
                    type="button"
                    onClick={() => updateTextStyle({ highlightColor: hl.value })}
                    style={{
                      backgroundColor: hl.value || "transparent",
                    }}
                    className={`w-3.5 h-3.5 rounded border text-[8px] flex items-center justify-center ${
                      activeEditStyle.highlightColor === hl.value
                        ? "border-[#FACC15] scale-110"
                        : "border-white/25"
                    }`}
                    title={`Highlight: ${hl.label}`}
                    aria-label={`Highlight ${hl.label}`}
                  >
                    {!hl.value && <span className="text-[#5E5E69]">×</span>}
                  </button>
                ))}
              </div>

              <div className="w-px h-4 bg-white/[0.1] mx-0.5" />

              {/* Duplicate / Delete / Commit */}
              <button
                type="button"
                onClick={() => {
                  if (!editing.stroke.text?.trim()) return;
                  const clone: WhiteboardStroke = {
                    ...editing.stroke,
                    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    start: {
                      x: Math.min(LOGICAL_W - activeEditStyle.boxWidth - 10, activeStart.x + 24),
                      y: Math.min(LOGICAL_H - 60, activeStart.y + 24),
                    },
                  };
                  commitEditing(editing);
                  onEmitStroke(clone);
                  openExistingText(clone);
                }}
                className="p-1.5 rounded-lg text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21]"
                title="Duplicate annotation"
                aria-label="Duplicate annotation"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = editing.stroke.id;
                  const wasNew = editing.isNew;
                  setEditingState(null);
                  if (!wasNew) onDeleteStroke(id);
                }}
                className="p-1.5 rounded-lg text-[#9E9EA9] hover:text-[#EF233C] hover:bg-[#1B1B21]"
                title="Delete annotation"
                aria-label="Delete annotation"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => commitEditing(editing)}
                className="p-1.5 rounded-lg bg-[#EF233C] text-white hover:bg-[#DC2626]"
                title="Done (Ctrl+Enter)"
                aria-label="Done editing"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Editable Box Frame */}
            <div
              style={{
                backgroundColor: activeEditStyle.highlightColor || "transparent",
              }}
              className="relative rounded-md border border-[#FACC15]/80 shadow-[0_0_0_1px_rgba(250,204,21,0.25)]"
            >
              <textarea
                ref={textareaRef}
                value={editing.stroke.text || ""}
                placeholder={
                  activeEditStyle.bulletList ? "• Type bullet note..." : "Type note..."
                }
                onChange={(e) => {
                  const val = e.target.value;
                  updateEditingStroke((prev) => ({ ...prev, text: val }), false);
                }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
                    e.preventDefault();
                    updateTextStyle({ bold: !activeEditStyle.bold });
                  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "i") {
                    e.preventDefault();
                    updateTextStyle({ italic: !activeEditStyle.italic });
                  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "u") {
                    e.preventDefault();
                    updateTextStyle({ underline: !activeEditStyle.underline });
                  } else if (((e.ctrlKey || e.metaKey) && e.key === "Enter") || e.key === "Escape") {
                    e.preventDefault();
                    commitEditing(editing);
                  }
                }}
                onBlur={(e) => {
                  if (
                    editorContainerRef.current &&
                    e.relatedTarget instanceof Node &&
                    editorContainerRef.current.contains(e.relatedTarget)
                  ) {
                    return;
                  }
                  commitEditing(editing);
                }}
                style={{
                  fontFamily: FONT_STACK_CSS[activeEditStyle.fontFamily],
                  fontSize: `${Math.max(10, activeEditStyle.fontSize * displayScale)}px`,
                  fontWeight: activeEditStyle.bold ? 700 : 400,
                  fontStyle: activeEditStyle.italic ? "italic" : "normal",
                  textDecoration:
                    [
                      activeEditStyle.underline ? "underline" : "",
                      activeEditStyle.strikethrough ? "line-through" : "",
                    ]
                      .filter(Boolean)
                      .join(" ") || "none",
                  textAlign: activeEditStyle.align,
                  color: editing.stroke.color,
                  lineHeight: 1.35,
                  padding: `${4 * displayScale}px ${6 * displayScale}px`,
                }}
                className="w-full block bg-transparent resize-none overflow-hidden focus:outline-none whitespace-pre-wrap placeholder:text-[#9E9EA9]/55"
                rows={1}
              />

              {/* Right-Edge Horizontal Resize Handle */}
              <div
                onMouseDown={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  dragModeRef.current = {
                    kind: "resize",
                    startClientX: e.clientX,
                    origW: activeEditStyle.boxWidth,
                  };
                }}
                className="absolute top-0 -right-1.5 w-3 h-full cursor-ew-resize flex items-center justify-center group"
                title="Drag to resize text wrap width"
              >
                <span className="w-1 h-4 rounded-full bg-[#FACC15] group-hover:scale-125 transition-transform" />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function CollaborativeWhiteboard({
  roomCode,
  roomTitle,
  pages,
  syncedActivePageId,
  strokes,
  liveStrokes,
  background,
  selfMateId,
  hostMateId,
  isHost,
  canWrite,
  hasPendingRequest,
  peers,
  writers,
  writeRequests,
  onFocusPage,
  onEmitLiveStroke,
  onEmitStroke,
  onUpdateStroke,
  onDeleteStroke,
  onUndo,
  onRedo,
  onClearPage,
  onAddPage,
  onDeletePage,
  onChangeBg,
  onRequestWrite,
  onCancelWriteRequest,
  onGrantWrite,
  onRevokeWrite,
  onRevokeAllWrite,
  onAskAiWithBoard,
  isEnlarged,
  onToggleEnlarge,
  onClose,
}: CollaborativeWhiteboardProps) {
  const [tool, setTool] = useState<LocalWhiteboardTool>("pen");
  const [color, setColor] = useState("#F5F5F7");
  const [width, setWidth] = useState(3);
  const [activePageId, setActivePageId] = useState(
    syncedActivePageId || pages[0]?.id || "page-1"
  );
  const [zoom, setZoom] = useState(1);
  const [isPanning, setIsPanning] = useState(false);
  const [accessPanelOpen, setAccessPanelOpen] = useState(false);

  const canvasMapRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const pageWrapperRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const prevPageCountRef = useRef(pages.length);
  const zoomRef = useRef(1);
  const lastFollowedPageRef = useRef(syncedActivePageId);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  const handleWriterFocusPage = useCallback(
    (pageId: string) => {
      setActivePageId(pageId);
      if (canWrite && pageId !== lastFollowedPageRef.current) {
        lastFollowedPageRef.current = pageId;
        onFocusPage(pageId);
      }
    },
    [canWrite, onFocusPage]
  );

  // Follow writer's active page smoothly on participant boards (without blocking manual scroll)
  useEffect(() => {
    if (!syncedActivePageId) return;
    setActivePageId(syncedActivePageId);
    if (!canWrite && syncedActivePageId !== lastFollowedPageRef.current) {
      lastFollowedPageRef.current = syncedActivePageId;
      const el = scrollContainerRef.current;
      const pageEl = pageWrapperRefs.current.get(syncedActivePageId);
      if (el && pageEl) {
        el.scrollTo({
          top: Math.max(0, pageEl.offsetTop - 16),
          behavior: "smooth",
        });
      }
    } else if (canWrite) {
      lastFollowedPageRef.current = syncedActivePageId;
    }
  }, [syncedActivePageId, canWrite, pages.length]);

  useEffect(() => {
    if (!pages.some((p) => p.id === activePageId)) {
      const fallback = pages[pages.length - 1]?.id || "page-1";
      setActivePageId(fallback);
    }
    if (pages.length > prevPageCountRef.current) {
      const newest = pages[pages.length - 1];
      if (newest) {
        setActivePageId(newest.id);
        setTimeout(() => {
          const el = scrollContainerRef.current;
          const pageEl = pageWrapperRefs.current.get(newest.id);
          if (el && pageEl) {
            el.scrollTo({ top: Math.max(0, pageEl.offsetTop - 16), behavior: "smooth" });
          } else if (el) {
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

  const registerPageElement = useCallback(
    (pageId: string, el: HTMLDivElement | null) => {
      if (el) pageWrapperRefs.current.set(pageId, el);
      else pageWrapperRefs.current.delete(pageId);
    },
    []
  );

  const adjustZoom = useCallback((next: number) => {
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(next * 100) / 100));
    zoomRef.current = clamped;
    setZoom(clamped);
  }, []);

  // Desktop mouse hand-cursor drag panning
  const handlePanPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === "touch") return; // mobile uses native 1-finger touch-pan-x/y + 2-finger pinch
    const el = scrollContainerRef.current;
    if (!el) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const origLeft = el.scrollLeft;
    const origTop = el.scrollTop;
    setIsPanning(true);

    const onMove = (ev: PointerEvent) => {
      el.scrollLeft = origLeft - (ev.clientX - startX);
      el.scrollTop = origTop - (ev.clientY - startY);
    };
    const onUp = () => {
      setIsPanning(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }, []);

  // Traditional Mobile Touchscreen 2-Finger Pinch-to-Zoom + Panning & Trackpad Ctrl+Wheel Zoom
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    let pinchStartDist = 0;
    let pinchStartZoom = 1;
    let pinchStartMidX = 0;
    let pinchStartMidY = 0;
    let pinchStartScrollLeft = 0;
    let pinchStartScrollTop = 0;

    const getTouchDist = (t1: Touch, t2: Touch) =>
      Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pinchStartDist = Math.max(1, getTouchDist(e.touches[0], e.touches[1]));
        pinchStartZoom = zoomRef.current;
        pinchStartMidX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        pinchStartMidY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        pinchStartScrollLeft = el.scrollLeft;
        pinchStartScrollTop = el.scrollTop;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchStartDist > 0) {
        e.preventDefault();
        const dist = getTouchDist(e.touches[0], e.touches[1]);
        const nextZoom = Math.min(
          MAX_ZOOM,
          Math.max(MIN_ZOOM, Math.round(pinchStartZoom * (dist / pinchStartDist) * 100) / 100)
        );
        const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;

        const rect = el.getBoundingClientRect();
        const anchorX = pinchStartMidX - rect.left + pinchStartScrollLeft;
        const anchorY = pinchStartMidY - rect.top + pinchStartScrollTop;
        const scaleRatio = nextZoom / Math.max(MIN_ZOOM, pinchStartZoom);

        zoomRef.current = nextZoom;
        setZoom(nextZoom);
        requestAnimationFrame(() => {
          el.scrollLeft = Math.max(
            0,
            anchorX * scaleRatio - (midX - rect.left)
          );
          el.scrollTop = Math.max(
            0,
            anchorY * scaleRatio - (midY - rect.top)
          );
        });
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchStartDist = 0;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = -e.deltaY * 0.0025;
        adjustZoom(zoomRef.current + delta);
      }
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("wheel", onWheel);
    };
  }, [adjustZoom]);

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

  const liveStrokesByPage = useMemo(() => {
    const map = new Map<string, WhiteboardStroke[]>();
    for (const p of pages) map.set(p.id, []);
    const fallbackPageId = pages[0]?.id || "page-1";
    for (const s of liveStrokes) {
      const pid = s.pageId && map.has(s.pageId) ? s.pageId : fallbackPageId;
      map.get(pid)?.push(s);
    }
    return map;
  }, [pages, liveStrokes]);

  const activePageIndex = Math.max(
    0,
    pages.findIndex((p) => p.id === activePageId)
  );

  /**
   * High-DPI 2x Multi-Page Composite PDF Export:
   * Renders every whiteboard page with its active background, vector strokes,
   * formatted rich-text annotations, and Meet-O-Mania footer bar into a crisp PDF.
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

      drawBackground(ctx, background);
      const pageStrokes = strokesByPage.get(page.id) ?? [];
      for (const s of pageStrokes) {
        renderStroke(ctx, s, background);
      }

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

  const handleAskAi = () => {
    const activeCanvas =
      canvasMapRef.current.get(activePageId) ??
      canvasMapRef.current.values().next().value;
    if (!activeCanvas) return;
    const dataUrl = activeCanvas.toDataURL("image/png");
    onAskAiWithBoard(dataUrl);
  };

  const tools: {
    id: LocalWhiteboardTool;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
  }[] = [
    { id: "hand", icon: Hand, label: "Drag / Pan Board (Hand)" },
    { id: "pen", icon: Pen, label: "Pen" },
    { id: "highlighter", icon: Highlighter, label: "Highlighter" },
    { id: "eraser", icon: Eraser, label: "Eraser" },
    { id: "line", icon: Minus, label: "Line" },
    { id: "arrow", icon: ArrowUpRight, label: "Arrow" },
    { id: "rect", icon: Square, label: "Rectangle" },
    { id: "circle", icon: Circle, label: "Circle" },
    { id: "text", icon: Type, label: "Text (Inline Editor)" },
  ];

  return (
    <div className="w-full h-full flex flex-col bg-[#0E0E11] rounded-xl overflow-hidden border border-white/[0.08]">
      {/* Functional Toolbar + Host Permission Controls */}
      <div className="px-3 py-2.5 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2 bg-[#141418] relative z-30">
        {canWrite ? (
          <div className="flex flex-wrap items-center gap-1">
            {tools.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setTool(t.id)}
                  className={`p-2 rounded-lg text-xs transition-colors ${
                    tool === t.id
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
                  className={`w-4 h-4 rounded-full border transition-transform ${
                    color === c ? "border-[#FACC15] scale-125" : "border-white/[0.2]"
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

            {!isHost && (
              <span className="ml-2 px-2 py-0.5 rounded-md bg-[#FACC15]/15 border border-[#FACC15]/40 font-mono text-[10px] text-[#FACC15]">
                WRITE APPROVED
              </span>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0E0E11] border border-white/[0.1] font-mono text-[10px] uppercase tracking-wider text-[#9E9EA9]">
              <Lock className="w-3.5 h-3.5 text-[#EF233C]" />
              View Only · Scroll Allowed
            </span>

            {hasPendingRequest ? (
              <button
                type="button"
                onClick={onCancelWriteRequest}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FACC15]/15 hover:bg-[#FACC15]/25 border border-[#FACC15]/45 text-xs font-semibold text-[#FACC15] transition-colors"
              >
                <span>Request Sent · Waiting for Host</span>
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onRequestWrite}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-fiery text-xs font-semibold text-white transition-all"
              >
                <Pen className="w-3.5 h-3.5" />
                <span>Request Write Access</span>
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Zoom In / Out + Reset Controls */}
          <div className="inline-flex items-center rounded-lg bg-[#0E0E11] border border-white/[0.08] overflow-hidden">
            <button
              type="button"
              onClick={() => adjustZoom(zoom - ZOOM_STEP)}
              disabled={zoom <= MIN_ZOOM}
              className="p-1.5 text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21] disabled:opacity-35 transition-colors"
              title="Zoom Out"
              aria-label="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => adjustZoom(1)}
              className="px-2 py-1 font-mono text-[10px] text-[#F5F5F7] hover:text-[#FACC15] border-x border-white/[0.08]"
              title="Reset Zoom to 100%"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => adjustZoom(zoom + ZOOM_STEP)}
              disabled={zoom >= MAX_ZOOM}
              className="p-1.5 text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21] disabled:opacity-35 transition-colors"
              title="Zoom In"
              aria-label="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <span className="px-2 py-1 rounded-lg bg-[#0E0E11] border border-white/[0.08] font-mono text-[10px] text-[#9E9EA9]">
            PG {activePageIndex + 1}/{pages.length}
          </span>

          {canWrite && (
            <>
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
            </>
          )}

          {isHost && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setAccessPanelOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  writeRequests.length > 0
                    ? "bg-[#EF233C]/15 border-[#EF233C]/60 text-[#F5F5F7]"
                    : writers.length > 0
                    ? "bg-[#FACC15]/15 border-[#FACC15]/45 text-[#FACC15]"
                    : "bg-[#1B1B21] border-white/[0.1] text-[#9E9EA9] hover:text-[#F5F5F7]"
                }`}
                title="Manage Whiteboard Write Permissions"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#FACC15]" />
                <span>Access</span>
                {(writeRequests.length > 0 || writers.length > 0) && (
                  <span className="px-1.5 py-0.2 rounded-full bg-[#EF233C] text-white font-mono text-[10px]">
                    {writeRequests.length > 0 ? writeRequests.length : writers.length}
                  </span>
                )}
              </button>

              {accessPanelOpen && (
                <div className="absolute right-0 top-full mt-2 w-72 rounded-xl bg-[#141418] border border-white/[0.14] shadow-2xl p-3 space-y-3 z-40">
                  <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#FACC15]">
                      Host Board Control
                    </span>
                    {writers.length > 0 && (
                      <button
                        type="button"
                        onClick={onRevokeAllWrite}
                        className="text-[10px] font-mono text-[#EF233C] hover:underline"
                      >
                        Lock All
                      </button>
                    )}
                  </div>

                  {writeRequests.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="font-mono text-[10px] uppercase text-[#9E9EA9]">
                        Pending Requests ({writeRequests.length})
                      </p>
                      {writeRequests.map((req) => (
                        <div
                          key={req.mateId}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#0E0E11] border border-[#EF233C]/35"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#F5F5F7] truncate">
                              {req.name}
                            </p>
                            <p className="font-mono text-[10px] text-[#5E5E69]">
                              {req.mateId}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onGrantWrite(req.mateId)}
                              className="p-1.5 rounded-md bg-emerald-600/25 hover:bg-emerald-600/40 text-emerald-300"
                              title="Approve Write Access"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRevokeWrite(req.mateId)}
                              className="p-1.5 rounded-md bg-[#EF233C]/20 hover:bg-[#EF233C]/35 text-[#EF233C]"
                              title="Decline Request"
                            >
                              <UserX className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    <p className="font-mono text-[10px] uppercase text-[#9E9EA9]">
                      Participants
                    </p>
                    {peers.filter((p) => p.mateId.toUpperCase() !== hostMateId.toUpperCase())
                      .length === 0 ? (
                      <p className="text-[11px] text-[#5E5E69]">
                        No other participants connected yet.
                      </p>
                    ) : (
                      peers
                        .filter((p) => p.mateId.toUpperCase() !== hostMateId.toUpperCase())
                        .map((peer) => {
                          const approved = writers.includes(peer.mateId.toUpperCase());
                          return (
                            <div
                              key={peer.mateId}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#0E0E11] border border-white/[0.06]"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-[#F5F5F7] truncate">
                                  {peer.name}
                                </p>
                                <p className="font-mono text-[10px] text-[#5E5E69]">
                                  {approved ? "Can Write" : "View Only"}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  approved
                                    ? onRevokeWrite(peer.mateId)
                                    : onGrantWrite(peer.mateId)
                                }
                                className={`px-2 py-1 rounded-md font-mono text-[10px] font-semibold transition-colors ${
                                  approved
                                    ? "bg-[#EF233C]/20 hover:bg-[#EF233C]/35 text-[#EF233C]"
                                    : "bg-[#FACC15]/15 hover:bg-[#FACC15]/25 text-[#FACC15]"
                                }`}
                              >
                                {approved ? "Revoke" : "Allow"}
                              </button>
                            </div>
                          );
                        })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onToggleEnlarge}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
              isEnlarged
                ? "bg-[#FACC15]/15 border-[#FACC15]/50 text-[#FACC15]"
                : "bg-[#1B1B21] hover:bg-[#24242C] border-white/[0.1] text-[#F5F5F7]"
            }`}
            title={
              isEnlarged
                ? "Restore participant video sidebars"
                : "Hide video tiles & enlarge Whiteboard locally"
            }
            aria-label={isEnlarged ? "Restore Whiteboard layout" : "Enlarge Whiteboard"}
          >
            {isEnlarged ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline font-mono text-[11px]">Restore</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline font-mono text-[11px]">Enlarge</span>
              </>
            )}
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

          {canWrite && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#9E9EA9] hover:text-[#F5F5F7] hover:bg-[#1B1B21]"
              title="Close Whiteboard"
              aria-label="Close Whiteboard"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Live Inline Host Approval Strip when Pending Requests Arrive */}
      {isHost && writeRequests.length > 0 && (
        <div className="px-4 py-2 border-b border-[#EF233C]/30 bg-[#1B1316] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#FACC15]">
              Write Requests:
            </span>
            {writeRequests.map((req) => (
              <div
                key={req.mateId}
                className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#0E0E11] border border-white/[0.1] text-xs"
              >
                <span className="font-medium text-[#F5F5F7]">{req.name}</span>
                <button
                  type="button"
                  onClick={() => onGrantWrite(req.mateId)}
                  className="px-2 py-0.5 rounded bg-emerald-600/30 hover:bg-emerald-600/45 text-emerald-300 font-mono text-[10px] font-semibold"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => onRevokeWrite(req.mateId)}
                  className="px-2 py-0.5 rounded bg-[#EF233C]/25 hover:bg-[#EF233C]/40 text-[#EF233C] font-mono text-[10px] font-semibold"
                >
                  Deny
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Scrollable + Pinch-Zoomable & Hand-Draggable Multi-Page Canvas Viewport */}
      <div
        ref={scrollContainerRef}
        className={`relative flex-1 min-h-0 overflow-auto p-3 sm:p-6 bg-[#070709] ${
          !canWrite || tool === "hand" ? (isPanning ? "cursor-grabbing" : "cursor-grab") : ""
        }`}
      >
        <div
          style={{
            width: `${zoom * 100}%`,
            maxWidth: `${Math.round(1024 * zoom)}px`,
            marginLeft: "auto",
            marginRight: "auto",
          }}
          className="space-y-6"
        >
          {pages.map((page, idx) => (
            <WhiteboardPageCanvas
              key={page.id}
              page={page}
              index={idx}
              totalPages={pages.length}
              isActive={
                canWrite
                  ? page.id === activePageId
                  : page.id === (syncedActivePageId || activePageId)
              }
              canWrite={canWrite}
              pageStrokes={strokesByPage.get(page.id) ?? []}
              livePageStrokes={liveStrokesByPage.get(page.id) ?? []}
              background={background}
              tool={tool}
              color={color}
              width={width}
              selfMateId={selfMateId}
              isPanning={isPanning}
              registerCanvas={registerCanvas}
              registerPageElement={registerPageElement}
              onActivatePage={handleWriterFocusPage}
              onPanPointerDown={handlePanPointerDown}
              onEmitLiveStroke={onEmitLiveStroke}
              onEmitStroke={onEmitStroke}
              onUpdateStroke={onUpdateStroke}
              onDeleteStroke={onDeleteStroke}
              onClearPage={onClearPage}
              onDeletePage={onDeletePage}
            />
          ))}

          {/* Bottom Scroll Action: Add Next Page (Host / Approved Writers only) */}
          {canWrite && (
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
          )}
        </div>
      </div>
    </div>
  );
}
