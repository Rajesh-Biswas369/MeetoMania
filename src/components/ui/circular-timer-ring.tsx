"use client";

import React, { useId } from "react";
import { cn } from "@/lib/utils";

interface CircularTimerRingProps {
  /** Completion percentage from 0 to 100 */
  progress: number;
  size?: number;
  strokeWidth?: number;
  variant?: "focus" | "break";
  className?: string;
  children?: React.ReactNode;
}

export function CircularTimerRing({
  progress,
  size = 240,
  strokeWidth = 6,
  variant = "focus",
  className,
  children,
}: CircularTimerRingProps) {
  const gradId = useId();
  const clamped = Math.min(100, Math.max(0, progress));
  const showIndicator = size >= 64;
  const edgePad = showIndicator ? Math.max(strokeWidth, 14) : strokeWidth;
  const radius = Math.max(4, (size - edgePad) / 2);
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const angleRad = (clamped / 100) * 2 * Math.PI;
  const indicatorX = size / 2 + radius * Math.cos(angleRad);
  const indicatorY = size / 2 + radius * Math.sin(angleRad);
  const accentColor = variant === "break" ? "#FACC15" : "#EF233C";

  return (
    <div
      className={cn("relative inline-flex items-center justify-center shrink-0", className)}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90 overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            {variant === "break" ? (
              <>
                <stop offset="0%" stopColor="#FDE047" />
                <stop offset="55%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#F59E0B" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#FF4518" />
                <stop offset="55%" stopColor="#EF233C" />
                <stop offset="100%" stopColor="#881337" />
              </>
            )}
          </linearGradient>
        </defs>

        {/* Visible Circumference Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={showIndicator ? "rgba(255, 255, 255, 0.16)" : "rgba(255, 255, 255, 0.12)"}
          strokeWidth={strokeWidth}
        />

        {/* Progress Arc */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: "stroke-dashoffset 0.35s ease-out" }}
        />

        {/* Circumference Indicator Knob (always visible along the ring) */}
        {showIndicator && (
          <g style={{ transition: "transform 0.35s ease-out" }}>
            <circle
              cx={indicatorX}
              cy={indicatorY}
              r={strokeWidth * 1.35}
              fill={variant === "break" ? "rgba(250, 204, 21, 0.28)" : "rgba(239, 35, 60, 0.32)"}
            />
            <circle
              cx={indicatorX}
              cy={indicatorY}
              r={strokeWidth * 0.78}
              fill={accentColor}
              stroke="#FFFFFF"
              strokeWidth={1.5}
            />
          </g>
        )}
      </svg>

      {children && (
        <div className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
          {children}
        </div>
      )}
    </div>
  );
}
