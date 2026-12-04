"use client";

import React from "react";
import { SessionProvider } from "next-auth/react";
import { MotionConfig } from "motion/react";
import { ToastProvider } from "@/components/ToastContext";
import { GlobalInviteListener } from "@/components/GlobalInviteListener";
import { TooltipProvider } from "@/components/ui/tooltip";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <MotionConfig reducedMotion="user">
        <TooltipProvider delayDuration={200}>
          <ToastProvider>
            <GlobalInviteListener />
            {children}
          </ToastProvider>
        </TooltipProvider>
      </MotionConfig>
    </SessionProvider>
  );
}
