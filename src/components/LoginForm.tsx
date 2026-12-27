"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import {
  Mail,
  Smartphone,
  Lock,
  Eye,
  EyeOff,
  UserPlus,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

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
  const [mode, setMode] = useState<"email" | "password" | "phone">("email");
  const [smsEnabled, setSmsEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/settings")
      .then((res) => res.json())
      .then((json: { smsLoginEnabled?: boolean }) => {
        if (!active) return;
        const enabled = Boolean(json.smsLoginEnabled);
        setSmsEnabled(enabled);
        if (!enabled) setMode((prev) => (prev === "phone" ? "email" : prev));
      })
      .catch(() => {
        // Keep SMS disabled on error
      });
    return () => {
      active = false;
    };
  }, []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState("");
  const [smsCode, setSmsCode] = useState("");
  const [smsSent, setSmsSent] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  // Approval-gated sign-up request state
  const [showSignup, setShowSignup] = useState(false);
  const [reqName, setReqName] = useState("");
  const [reqEmail, setReqEmail] = useState("");
  const [reqNote, setReqNote] = useState("");
  const [reqSent, setReqSent] = useState(false);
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

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !password) {
      setError("Please enter both your email address and password.");
      return;
    }

    setBusy(true);
    const supabase = createClient();
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: trimmed,
      password,
    });
    setBusy(false);

    if (authError) {
      setError("Incorrect email or password. Or switch to Email Link above!");
      return;
    }

    router.push(nextPath);
    router.refresh();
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

  async function handleSignupRequest(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!reqName.trim() || !reqEmail.trim()) {
      setError("Please enter both your name and email address.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/signup-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: reqName.trim(),
          email: reqEmail.trim().toLowerCase(),
          note: reqNote.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { error?: string };
      setBusy(false);
      if (!res.ok) {
        setError(json.error || "Could not submit your request.");
        return;
      }
      setReqSent(true);
    } catch {
      setBusy(false);
      setError("Network error submitting your request. Please try again.");
    }
  }

  if (reqSent) {
    return (
      <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-4 sm:p-6 text-center space-y-2 sm:space-y-3">
        <CheckCircle2 className="w-9 h-9 sm:w-12 sm:h-12 text-emerald-600 mx-auto" />
        <h2 className="text-xl sm:text-2xl font-extrabold text-emerald-950">
          Request Sent!
        </h2>
        <p className="text-slate-700 text-sm sm:text-lg leading-snug sm:leading-relaxed">
          Thanks, <strong className="text-slate-900">{reqName}</strong>! Once the
          organizer approves{" "}
          <strong className="text-slate-900 break-all">{reqEmail}</strong>, you&apos;ll
          be able to log in with Email Link.
        </p>
        <button
          type="button"
          onClick={() => {
            setReqSent(false);
            setShowSignup(false);
            setError(null);
          }}
          className="wb-btn-secondary min-h-[42px] sm:min-h-[48px] py-2 text-sm sm:text-base mt-1"
        >
          Back to Sign In
        </button>
      </div>
    );
  }

  if (showSignup) {
    return (
      <div className="space-y-3 sm:space-y-4">
        <div className="text-center">
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Request to Join
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm font-semibold mt-0.5">
            The organizer will approve your request before you can sign in.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 bg-red-50 border-2 border-red-300 text-red-900 rounded-2xl p-3 font-bold text-sm"
          >
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSignupRequest} className="space-y-2.5 sm:space-y-3">
          <div>
            <label htmlFor="req-name" className="wb-label text-sm sm:text-base">
              Your Name *
            </label>
            <input
              id="req-name"
              type="text"
              className="wb-input min-h-[44px] sm:min-h-[50px] py-2 text-base"
              placeholder="Example: Aunt Linda"
              value={reqName}
              onChange={(e) => setReqName(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="req-email" className="wb-label text-sm sm:text-base">
              Email Address *
            </label>
            <input
              id="req-email"
              type="email"
              className="wb-input min-h-[44px] sm:min-h-[50px] py-2 text-base"
              placeholder="name@example.com"
              value={reqEmail}
              onChange={(e) => setReqEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="req-note" className="wb-label text-sm sm:text-base">
              Quick Note (optional)
            </label>
            <input
              id="req-note"
              type="text"
              className="wb-input min-h-[44px] sm:min-h-[50px] py-2 text-base"
              placeholder="Example: It's Linda from Texas!"
              value={reqNote}
              onChange={(e) => setReqNote(e.target.value)}
            />
          </div>
          <button type="submit" disabled={busy} className="wb-btn-green w-full min-h-[46px] sm:min-h-[52px]">
            <UserPlus className="w-5 h-5" />
            <span>{busy ? "Sending request..." : "Send Request"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowSignup(false);
              setError(null);
            }}
            className="wb-btn-secondary w-full min-h-[42px] sm:min-h-[46px] py-2 text-sm sm:text-base"
          >
            Back to Sign In
          </button>
        </form>
      </div>
    );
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
      {/* Mode toggle: Email Link | Password (+ Text Message when superuser enables SMS) */}
      <div
        className={`grid gap-1.5 bg-slate-100 p-1.5 rounded-2xl ${
          smsEnabled ? "grid-cols-3" : "grid-cols-2"
        }`}
      >
        <button
          type="button"
          onClick={() => {
            setMode("email");
            setSmsSent(false);
            setError(null);
          }}
          className={`flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl font-extrabold text-sm sm:text-base transition cursor-pointer ${
            mode === "email"
              ? "bg-white text-red-800 shadow"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Mail className="w-4 h-4 sm:w-5 sm:h-5" />
          <span>Email Link</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("password");
            setSmsSent(false);
            setError(null);
          }}
          className={`flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl font-extrabold text-sm sm:text-base transition cursor-pointer ${
            mode === "password"
              ? "bg-white text-red-800 shadow"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Lock className="w-4 h-4 sm:w-5 sm:h-5" />
          <span>Password</span>
        </button>
        {smsEnabled && (
          <button
            type="button"
            onClick={() => {
              setMode("phone");
              setError(null);
            }}
            className={`flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl font-extrabold text-sm sm:text-base transition cursor-pointer ${
              mode === "phone"
                ? "bg-white text-red-800 shadow"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Smartphone className="w-4 h-4 sm:w-5 sm:h-5" />
            <span>Text</span>
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 bg-red-50 border-2 border-red-300 text-red-900 rounded-2xl p-3.5 font-bold text-sm sm:text-base"
        >
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {mode === "email" ? (
        <form onSubmit={handleSendEmailLink} className="space-y-3 sm:space-y-4">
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
          <p className="text-center text-slate-600 text-xs sm:text-sm font-semibold">
            Invite-only: only authorized family members can receive a sign-in link.
          </p>
        </form>
      ) : mode === "password" ? (
        <form onSubmit={handlePasswordLogin} className="space-y-3 sm:space-y-4">
          <div>
            <label htmlFor="pw-email" className="wb-label">
              Your Email Address
            </label>
            <input
              id="pw-email"
              type="email"
              autoComplete="email"
              className="wb-input"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="pw-input" className="wb-label">
              Password
            </label>
            <div className="relative">
              <input
                id="pw-input"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                className="wb-input pr-12"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-5 h-5" />
                ) : (
                  <Eye className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>
          <button type="submit" disabled={busy} className="wb-btn-primary w-full">
            <span>{busy ? "Signing in..." : "Sign In"}</span>
            <ArrowRight className="w-5 h-5" />
          </button>
          <p className="text-center text-slate-600 text-xs sm:text-sm font-semibold">
            Don&apos;t have a password? Tap <strong>Email Link</strong> above!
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

      {/* Subtle approval-gated sign-up link */}
      <div className="pt-2 border-t border-slate-200 text-center">
        <button
          type="button"
          onClick={() => {
            setShowSignup(true);
            setError(null);
          }}
          className="inline-flex items-center gap-1.5 text-sm sm:text-base font-extrabold text-red-700 hover:text-red-900 underline underline-offset-4 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>New here? Request to Sign Up</span>
        </button>
      </div>
    </div>
  );
}
