"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { Mail, Smartphone, ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";

interface LoginFormProps {
  nextPath?: string;
  initialError?: string;
}

function friendlyAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (
    lower.includes("signups not allowed") ||
    lower.includes("user not found") ||
    lower.includes("not found") ||
    lower.includes("invalid login")
  ) {
    return "That email or phone number isn't on the family list yet. Please ask your family organizer to add you first!";
  }
  return message;
}

export function LoginForm({ nextPath = "/", initialError }: LoginFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"email" | "phone">("email");
  const [smsEnabled, setSmsEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/settings")
      .then((res) => res.json())
      .then((json: { smsLoginEnabled?: boolean }) => {
        if (!active) return;
        const enabled = Boolean(json.smsLoginEnabled);
        setSmsEnabled(enabled);
        if (!enabled) setMode("email");
      })
      .catch(() => {
        // Keep SMS disabled on error
      });
    return () => {
      active = false;
    };
  }, []);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [smsCode, setSmsCode] = useState("");
  const [smsSent, setSmsSent] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  async function handleSendEmailLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setError("Please type your email address.");
      return;
    }

    setBusy(true);
    const supabase = createClient();
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
      nextPath
    )}`;
    const { error: authError } = await supabase.auth.signInWithOtp({
      email: trimmed,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: redirectTo,
      },
    });
    setBusy(false);

    if (authError) {
      setError(friendlyAuthError(authError.message));
      return;
    }
    setEmailSent(true);
  }

  async function handleSendSmsCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleaned = phone.trim();
    if (!cleaned) {
      setError("Please type your cell phone number.");
      return;
    }
    const formatted = cleaned.startsWith("+")
      ? cleaned
      : `+1${cleaned.replace(/\D/g, "")}`;

    setBusy(true);
    const supabase = createClient();
    const { error: authError } = await supabase.auth.signInWithOtp({
      phone: formatted,
      options: {
        shouldCreateUser: false,
      },
    });
    setBusy(false);

    if (authError) {
      setError(friendlyAuthError(authError.message));
      return;
    }
    setPhone(formatted);
    setSmsSent(true);
  }

  async function handleVerifySmsCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!smsCode.trim()) {
      setError("Please enter the code from your text message.");
      return;
    }

    setBusy(true);
    const supabase = createClient();
    const { error: authError } = await supabase.auth.verifyOtp({
      phone,
      token: smsCode.trim(),
      type: "sms",
    });
    setBusy(false);

    if (authError) {
      setError(friendlyAuthError(authError.message));
      return;
    }

    router.push(nextPath);
    router.refresh();
  }

  if (emailSent) {
    return (
      <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-4 sm:p-6 text-center space-y-2 sm:space-y-3">
        <CheckCircle2 className="w-9 h-9 sm:w-12 sm:h-12 text-emerald-600 mx-auto" />
        <h2 className="text-xl sm:text-2xl font-extrabold text-emerald-950">
          Check your email!
        </h2>
        <p className="text-slate-700 text-sm sm:text-lg leading-snug sm:leading-relaxed">
          We sent a sign-in link to{" "}
          <strong className="text-slate-900 break-all">{email}</strong>. Open it
          and tap the button — no password needed!
        </p>
        <p className="text-slate-600 text-xs sm:text-sm">
          Don&apos;t see it? Check your spam or junk folder.
        </p>
        <button
          type="button"
          onClick={() => {
            setEmailSent(false);
            setError(null);
          }}
          className="wb-btn-secondary min-h-[42px] sm:min-h-[48px] py-2 text-sm sm:text-base mt-1"
        >
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Show Email / Text Message toggle only when superuser enables SMS */}
      {smsEnabled && (
        <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1.5 rounded-2xl">
          <button
            type="button"
            onClick={() => {
              setMode("email");
              setSmsSent(false);
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 min-h-[48px] rounded-xl font-extrabold text-base transition cursor-pointer ${
              mode === "email"
                ? "bg-white text-red-800 shadow"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Mail className="w-5 h-5" />
            Email Link
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("phone");
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 min-h-[48px] rounded-xl font-extrabold text-base transition cursor-pointer ${
              mode === "phone"
                ? "bg-white text-red-800 shadow"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Smartphone className="w-5 h-5" />
            Text Message
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 bg-red-50 border-2 border-red-300 text-red-900 rounded-2xl p-4 font-bold"
        >
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {mode === "email" ? (
        <form onSubmit={handleSendEmailLink} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="wb-label">
              Your Email Address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              className="wb-input"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <button type="submit" disabled={busy} className="wb-btn-primary w-full">
            <span>{busy ? "Sending link..." : "Send My Sign-In Link"}</span>
            <ArrowRight className="w-5 h-5" />
          </button>
          <p className="text-center text-slate-600 text-sm font-semibold">
            Invite-only: only authorized family members can receive a sign-in link.
          </p>
        </form>
      ) : !smsSent ? (
        <form onSubmit={handleSendSmsCode} className="space-y-4">
          <div>
            <label htmlFor="login-phone" className="wb-label">
              Your Cell Phone Number
            </label>
            <input
              id="login-phone"
              type="tel"
              autoComplete="tel"
              className="wb-input"
              placeholder="(555) 123-4567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>
          <button type="submit" disabled={busy} className="wb-btn-primary w-full">
            <span>{busy ? "Sending text..." : "Text Me a Sign-In Code"}</span>
            <ArrowRight className="w-5 h-5" />
          </button>
          <p className="text-center text-slate-600 text-sm font-semibold">
            Invite-only: only authorized family members can receive a code.
          </p>
        </form>
      ) : (
        <form onSubmit={handleVerifySmsCode} className="space-y-4">
          <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-4 text-emerald-950 font-bold text-center">
            We sent a 6-digit code to {phone}.
          </div>
          <div>
            <label htmlFor="login-code" className="wb-label">
              Enter Your 6-Digit Code
            </label>
            <input
              id="login-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              className="wb-input text-center text-2xl tracking-widest font-extrabold"
              placeholder="123456"
              value={smsCode}
              onChange={(e) => setSmsCode(e.target.value)}
              required
            />
          </div>
          <button type="submit" disabled={busy} className="wb-btn-green w-full">
            {busy ? "Checking code..." : "Sign Me In"}
          </button>
          <button
            type="button"
            onClick={() => setSmsSent(false)}
            className="wb-btn-secondary w-full"
          >
            Send a new code
          </button>
        </form>
      )}
    </div>
  );
}
