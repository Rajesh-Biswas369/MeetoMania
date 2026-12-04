"use client";

import React, { Suspense, useEffect, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { BrandWordmark } from "@/components/BrandWordmark";

function getSafeCallbackUrl(raw: string | null): string {
  if (!raw) return "/dashboard";
  const trimmed = raw.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }
  if (typeof window !== "undefined") {
    try {
      const parsed = new URL(trimmed);
      if (parsed.origin === window.location.origin) {
        return `${parsed.pathname}${parsed.search}${parsed.hash}` || "/dashboard";
      }
    } catch {
      // Invalid URL -> fall back to /dashboard
    }
  }
  return "/dashboard";
}

function LoginCardContent() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const safeCallbackUrl = getSafeCallbackUrl(searchParams.get("callbackUrl"));
  const isJoiningRoom = safeCallbackUrl.startsWith("/room/");

  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (status === "authenticated") {
      router.replace(safeCallbackUrl);
    }
  }, [status, router, safeCallbackUrl]);

  useEffect(() => {
    const authError = searchParams.get("error");
    if (authError) {
      setErrorMsg("Google sign-in could not be completed. Please try again.");
    }
  }, [searchParams]);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setGoogleLoading(true);
    try {
      await signIn("google", { callbackUrl: safeCallbackUrl });
    } catch {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="relative rounded-2xl bg-[#141418] border border-white/[0.08] shadow-2xl overflow-hidden">
      {/* Razor-thin Fiery Red to Vibrant Gold top hairline */}
      <div className="h-[2px] w-full bg-gradient-to-r from-[#EF233C] via-[#F5F5F7]/60 to-[#FACC15]" />

      <div className="p-8">
        <div className="flex flex-col items-center text-center">
          <BrandWordmark size="lg" />
          <h1 className="mt-6 text-2xl font-bold tracking-[-0.03em] text-[#F5F5F7]">
            Continue with Meet-O-Mania
          </h1>
          <p className="mt-2 text-sm text-[#9E9EA9] leading-relaxed">
            Provision your permanent 6-character{" "}
            <span className="font-mono text-[#FACC15]">MM ID</span> to host or join synchronized
            study rooms.
          </p>
        </div>

        {isJoiningRoom && (
          <div className="mt-5 p-3 rounded-xl bg-[#FACC15]/10 border border-[#FACC15]/35 text-xs font-medium text-[#FACC15] text-center">
            Sign in to join your study session
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 p-3 rounded-xl bg-[#EF233C]/10 border border-[#EF233C]/35 text-xs text-[#F5F5F7]">
            {errorMsg}
          </div>
        )}

        <div className="mt-7">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading || status === "loading"}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-xl bg-[#F5F5F7] hover:bg-white text-[#070709] font-semibold text-sm transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>
              {googleLoading
                ? "Connecting to Meet-O-Mania..."
                : "Continue with Google via Meet-O-Mania"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-[#070709] hero-atmosphere flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="inline-block font-mono text-xs text-[#9E9EA9] hover:text-[#F5F5F7] mb-6 transition-colors"
        >
          ← Back to Meet-O-Mania
        </Link>

        <Suspense
          fallback={
            <div className="studio-surface rounded-2xl p-8 text-center text-sm text-[#9E9EA9]">
              Loading Meet-O-Mania Sign-In...
            </div>
          }
        >
          <LoginCardContent />
        </Suspense>
      </div>
    </div>
  );
}
