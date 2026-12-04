import React from "react";

interface BrandWordmarkProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
}

export function BrandWordmark({ size = "md", showText = true }: BrandWordmarkProps) {
  const dim = size === "sm" ? 20 : size === "lg" ? 28 : 22;
  const textClass =
    size === "sm" ? "text-sm" : size === "lg" ? "text-2xl" : "text-base";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      {/* Sharp minimal M monogram splitting Fiery Red & Vibrant Gold */}
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="mom-red" x1="0" y1="0" x2="12" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF4518" />
            <stop offset="100%" stopColor="#EF233C" />
          </linearGradient>
          <linearGradient id="mom-gold" x1="12" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>
        <rect x="0.5" y="0.5" width="23" height="23" rx="6" fill="#070709" stroke="rgba(255,255,255,0.12)" />
        {/* Left & center-left fiery red stroke */}
        <path
          d="M5.5 18V6.5L12 13.5"
          stroke="url(#mom-red)"
          strokeWidth="2.3"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        {/* Center-right & right vibrant gold stroke */}
        <path
          d="M12 13.5L18.5 6.5V18"
          stroke="url(#mom-gold)"
          strokeWidth="2.3"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <circle cx="12" cy="18.2" r="1.2" fill="#F5F5F7" />
      </svg>

      {showText && (
        <span className={`font-bold tracking-[-0.03em] leading-none ${textClass}`}>
          <span
            className={
              size === "sm"
                ? "text-[#EF233C]"
                : "bg-gradient-to-br from-[#FF4518] via-[#EF233C] to-[#DC2626] bg-clip-text text-transparent"
            }
          >
            Meet
          </span>
          <span className="text-[#F5F5F7] tracking-[-0.05em]">-O-</span>
          <span
            className={
              size === "sm"
                ? "text-[#FACC15]"
                : "bg-gradient-to-br from-[#FDE047] via-[#FACC15] to-[#F59E0B] bg-clip-text text-transparent"
            }
          >
            Mania
          </span>
        </span>
      )}
    </div>
  );
}
