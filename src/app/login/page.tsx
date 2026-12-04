"use client";

import React, { Suspense, useEffect, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { BrandWordmark } from "@/components/BrandWordmark";
import { useToast } from "@/components/ToastContext";
import { Eye, EyeOff } from "lucide-react";

function LoginCardContent() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { addToast } = useToast();

  const [googleLoading, setGoogleLoading] = useState(false);
  const [credLoading, setCredLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/dashboard");
    }
  }, [status, router]);

  useEffect(() => {
    const authError = searchParams.get("error");
    if (authError) {
      if (authError === "CredentialsSignin") {
        setErrorMsg("Invalid email or password. Demo credentials: xyz223@gmail.com / xyz223@");
      } else {
        setErrorMsg(
          "Google OAuth credentials are not configured in .env yet. Use the demo email sign-in below."
        );
      }
    }
  }, [searchParams]);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setGoogleLoading(true);
    try {
      await signIn("google", { callbackUrl: "/dashboard" });
    } catch {
      setGoogleLoading(false);
    }
  };

  const handleCredentialsSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setCredLoading(true);
    try {
      const res = await signIn("credentials", {
        email: email.trim(),
        password,
        redirect: false,
        callbackUrl: "/dashboard",
      });
      if (!res || res.error || !res.ok) {
        const msg = "Invalid email or password. Demo account: xyz223@gmail.com / xyz223@";
        setErrorMsg(msg);
        addToast({ type: "error", title: "Sign-in failed", description: msg });
        setCredLoading(false);
        return;
      }
      addToast({ type: "success", title: "Signed in to Meet-O-Mania" });
      router.push("/dashboard");
      router.refresh();
    } catch {
      setErrorMsg("Could not sign in. Please try again.");
      setCredLoading(false);
    }
  };

  const fillDemo = () => {
    setEmail("xyz223@gmail.com");
    setPassword("xyz223@");
    setErrorMsg(null);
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

        {errorMsg && (
          <div className="mt-5 p-3 rounded-xl bg-[#EF233C]/10 border border-[#EF233C]/35 text-xs text-[#F5F5F7]">
            {errorMsg}
          </div>
        )}

        <div className="mt-7">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading || credLoading || status === "loading"}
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

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/[0.08]" />
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5E5E69]">
            or credentials
          </span>
          <div className="h-px flex-1 bg-white/[0.08]" />
        </div>

        <form onSubmit={handleCredentialsSignIn} className="space-y-4">
          <div>
            <label className="block font-mono text-[11px] uppercase tracking-wider text-[#9E9EA9] mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="xyz223@gmail.com"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E0E11] border border-white/[0.08] text-sm text-[#F5F5F7] placeholder-[#5E5E69] focus:outline-none focus:border-[#EF233C]/60"
            />
          </div>

          <div>
            <label className="block font-mono text-[11px] uppercase tracking-wider text-[#9E9EA9] mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[#0E0E11] border border-white/[0.08] text-sm text-[#F5F5F7] placeholder-[#5E5E69] focus:outline-none focus:border-[#EF233C]/60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5E5E69] hover:text-[#F5F5F7] transition-colors"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0E0E11] border border-white/[0.08] text-[11px]">
            <span className="text-[#9E9EA9] truncate font-mono">
              xyz223@gmail.com / xyz223@
            </span>
            <button
              type="button"
              onClick={fillDemo}
              className="px-2.5 py-1 rounded-md bg-[#1B1B21] hover:bg-[#24242C] border border-[#FACC15]/30 text-[#FACC15] font-medium shrink-0 transition-colors"
            >
              Auto-fill
            </button>
          </div>

          <button
            type="submit"
            disabled={credLoading || googleLoading || status === "loading"}
            className="w-full py-3 rounded-xl bg-fiery text-sm font-semibold text-white transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {credLoading ? "Signing in..." : "Sign in to Meet-O-Mania"}
          </button>
        </form>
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
