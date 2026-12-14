'use client';

import React, { useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { useRouter } from "next/navigation";
import { useAdminAuth } from "../context/AdminAuthContext";
import { Button, Input } from "./ui";
import { ArrowLeft, Leaf, ShieldCheck, LayoutDashboard, KeyRound } from "lucide-react";
import type { ApiError } from "../types";

interface AuthResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

/** Admin login returns the JWT directly, or a temp token when 2FA is required. */
type AdminLoginData = string | { requires2FA?: boolean; tempToken: string };

interface LoginProps {
  setToken?: (token: string) => void;
}

const Login = ({ setToken: propSetToken }: LoginProps) => {
  const { setToken: contextSetToken, backendUrl } = useAdminAuth();
  const setToken = propSetToken || contextSetToken;
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  // 2FA Verification State
  const [is2FAActive, setIs2FAActive] = useState(false);
  const [tempToken, setTempToken] = useState("");
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [isBackupMode, setIsBackupMode] = useState(false);
  const [loading2FA, setLoading2FA] = useState(false);

  const onSubmitHandler = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await axios.post<AuthResponse<AdminLoginData>>(backendUrl + "/api/v1/user/admin", {
        email: email.trim(),
        // Sent exactly as typed: account passwords are stored untrimmed
        password,
      });

      if (res.data.success) {
        const loginData = res.data.data;
        if (typeof loginData === "object" && loginData?.requires2FA) {
          setTempToken(loginData.tempToken);
          setIs2FAActive(true);
          setTwoFactorCode("");
          setIsBackupMode(false);
          toast.info("Two-Factor Authentication required. Please enter your code.");
          setLoading(false);
          return;
        }

        toast.success("Welcome back!");
        const tokenData = loginData as string;
        if (typeof window !== "undefined") {
          localStorage.setItem("token", tokenData);
        }
        if (setToken) {
          setToken(tokenData);
        }
        router.push("/dashboard");
      } else {
        toast.error(res.data.message);
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Authentication failed. Please check your credentials."
      );
    } finally {
      setLoading(false);
    }
  };

  const onVerify2FAHandler = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!twoFactorCode.trim()) {
      toast.error(isBackupMode ? "Please enter your backup code" : "Please enter the 6-digit code");
      return;
    }

    setLoading2FA(true);
    try {
      const res = await axios.post<AuthResponse<string>>(backendUrl + "/api/v1/user/2fa/verify-login", {
        tempToken,
        code: twoFactorCode.trim(),
        isBackupCode: isBackupMode,
      });

      if (res.data.success) {
        toast.success("Security verified! Access granted.");
        const tokenData = res.data.data;
        if (typeof window !== "undefined") {
          localStorage.setItem("token", tokenData);
        }
        if (setToken) {
          setToken(tokenData);
        }
        setIs2FAActive(false);
        router.push("/dashboard");
      } else {
        toast.error(res.data.message);
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(
        error.response?.data?.message ||
          error.message ||
          "2FA verification failed. Please check your code."
      );
    } finally {
      setLoading2FA(false);
    }
  };

  const storeUrl = process.env.NEXT_PUBLIC_STORE_URL || "http://localhost:5173";

  return (
    <div className="min-h-screen flex flex-col bg-surface text-ink">
      {/* Minimal header (storefront sign-in) */}
      <header className="h-[88px] sm:h-[105px] shrink-0 flex items-center justify-between px-6 sm:px-12 border-b border-border">
        <span className="dark:bg-ivory dark:rounded-lg dark:p-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/urbix-logo.svg" alt="URBIX" width={69} height={68.26} className="block h-14 w-auto sm:h-[68px]" />
        </span>
        <a href={storeUrl} className="inline-flex items-center gap-2.5 text-[15px] font-semibold text-ink hover:text-primary transition-colors">
          <ArrowLeft className="w-5 h-5" />
          <span className="hidden sm:inline">Back to storefront</span>
          <span className="sm:hidden">Store</span>
        </a>
      </header>

      <main className="flex-1 w-full max-w-[1440px] mx-auto grid lg:grid-cols-[624fr_528fr] gap-10 lg:gap-24 px-6 sm:px-12 py-8 sm:py-10">
        {/* Brand panel */}
        <section className="relative hidden lg:block min-h-[640px] rounded-2xl overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/signin-panel.jpg" alt="" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-espresso/0 from-25% to-espresso/90" />
          <div className="absolute left-12 right-12 bottom-12 flex flex-col items-start gap-4">
            <span className="inline-flex items-center gap-2 px-3.5 py-[7px] rounded-full bg-sand text-primary text-[13px] font-semibold">
              <Leaf className="w-4 h-4" />
              URBIX Admin
            </span>
            <h2 className="font-heading text-[44px] leading-[1.1] font-semibold tracking-[-0.02em] text-white">
              The kitchen behind every order.
            </h2>
            <p className="text-[17px] leading-normal text-white/80">
              Manage your catalog, orders, payments and reviews in one place.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <span className="inline-flex items-center gap-2 px-3.5 py-[9px] rounded-full bg-white/15 border border-white/25 text-white text-sm font-medium">
                <LayoutDashboard className="w-4 h-4" /> Live dashboard
              </span>
              <span className="inline-flex items-center gap-2 px-3.5 py-[9px] rounded-full bg-white/15 border border-white/25 text-white text-sm font-medium">
                <ShieldCheck className="w-4 h-4" /> 2FA protected
              </span>
            </div>
          </div>
        </section>

        {/* Form column */}
        <section className="w-full max-w-[528px] mx-auto lg:mx-0 flex flex-col justify-center gap-7 py-4">
          {is2FAActive ? (
            <>
              <div className="space-y-2.5">
                <p className="eyebrow">Two-factor check</p>
                <h1 className="font-heading text-4xl sm:text-5xl font-semibold tracking-[-0.02em]">Verify it&apos;s you</h1>
                <p className="text-lg leading-[1.45]">
                  {isBackupMode
                    ? "Enter one of your 8-character backup codes."
                    : "Enter the 6-digit code from your authenticator app."}
                </p>
              </div>

              <form onSubmit={onVerify2FAHandler} className="flex flex-col gap-7">
                <div className="flex flex-col gap-2">
                  <label htmlFor="twofa-code" className="form-label text-[15px]">
                    {isBackupMode ? "Backup code" : "Security code"}
                  </label>
                  <input
                    id="twofa-code"
                    type="text"
                    autoFocus
                    autoComplete="one-time-code"
                    inputMode={isBackupMode ? "text" : "numeric"}
                    maxLength={isBackupMode ? 12 : 6}
                    value={twoFactorCode}
                    onChange={(e) => setTwoFactorCode(e.target.value)}
                    placeholder={isBackupMode ? "XXXX-XXXX" : "123456"}
                    className="form-input h-[54px] text-center text-xl tracking-[0.4em] font-semibold"
                    required
                  />
                </div>

                <Button type="submit" loading={loading2FA} variant="primary" size="lg" className="w-full h-[58px] text-lg shadow-primary">
                  Verify &amp; sign in
                </Button>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 text-[15px]">
                <button
                  type="button"
                  onClick={() => {
                    setIs2FAActive(false);
                    setTempToken("");
                    setTwoFactorCode("");
                  }}
                  className="inline-flex items-center gap-2 font-semibold text-ink hover:text-primary cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsBackupMode(!isBackupMode);
                    setTwoFactorCode("");
                  }}
                  className="font-semibold text-primary underline underline-offset-2 cursor-pointer"
                >
                  {isBackupMode ? "Use authenticator code" : "Use a backup code"}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-2.5">
                <p className="eyebrow">Welcome back</p>
                <h1 className="font-heading text-4xl sm:text-5xl font-semibold tracking-[-0.02em]">Sign in to URBIX Admin</h1>
                <p className="text-lg leading-[1.45]">Manage products, orders and customers.</p>
              </div>

              <form onSubmit={onSubmitHandler} className="flex flex-col gap-7">
                <Input
                  label="Email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@urbix.in"
                  className="h-[54px] text-base"
                />

                <Input
                  label="Password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-[54px] text-base"
                />

                <Button type="submit" loading={loading} variant="primary" size="lg" className="w-full h-[58px] text-lg shadow-primary">
                  Sign in
                </Button>
              </form>

              <div className="card-sand rounded-xl flex items-center gap-3.5 px-5 py-4">
                <KeyRound className="w-[22px] h-[22px] shrink-0 text-primary dark:text-primary-300" />
                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-semibold">Protected by two-factor sign-in</p>
                  <p className="text-sm">If 2FA is on, we&apos;ll ask for your code next.</p>
                </div>
              </div>

              <p className="text-[13px] leading-normal">For authorised URBIX staff only. Activity is logged.</p>
            </>
          )}
        </section>
      </main>

      <footer className="shrink-0 bg-canvas px-6 sm:px-12 py-5 text-sm text-ink">
        © {new Date().getFullYear()} URBIX · Falak Food Industries Pvt. Ltd.
      </footer>
    </div>
  );
};

export default Login;
