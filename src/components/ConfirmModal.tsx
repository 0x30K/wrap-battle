"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "primary" | "danger" | "green";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "Yes, Continue",
  cancelLabel = "Cancel",
  tone = "primary",
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const confirmClass = tone === "green" ? "wb-btn-green" : "wb-btn-primary";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wb-confirm-title"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        className="animate-wb-pop relative w-full max-w-2xl drop-shadow-[0_28px_55px_rgba(0,0,0,0.75)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Wooden Christmas sign background (transparent outer edges) */}
        <img
          src="/images/modal-bg.png"
          alt=""
          aria-hidden="true"
          className="w-full h-auto block select-none pointer-events-none"
        />

        {/* Content positioned safely inside the inner wooden planks */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-[13%] sm:px-[14%] py-[18%] sm:py-[16%]">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close"
            className="absolute top-[18%] right-[11%] p-1.5 sm:p-2 rounded-full bg-slate-950/55 hover:bg-slate-950/80 text-amber-50 border border-amber-200/40 transition cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <div className="space-y-1.5 sm:space-y-2.5 max-w-md">
            <h3
              id="wb-confirm-title"
              className="wb-sign-title text-xl sm:text-3xl font-extrabold text-[#fffdf2] leading-tight"
            >
              {title}
            </h3>
            <p className="wb-sign-body text-sm sm:text-lg font-extrabold text-[#fff7e0] leading-snug sm:leading-relaxed">
              {message}
            </p>
          </div>

          <div className="flex flex-row justify-center gap-2.5 sm:gap-3 pt-3 sm:pt-5 w-full max-w-sm">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="wb-btn-secondary flex-1 min-h-[42px] sm:min-h-[48px] px-3 sm:px-5 text-sm sm:text-base bg-[#fffdf4] border-amber-200 text-slate-900 shadow-lg hover:bg-white"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={busy}
              className={`${confirmClass} flex-1 min-h-[42px] sm:min-h-[48px] px-3 sm:px-5 text-sm sm:text-base border border-white/25 shadow-lg`}
            >
              {busy ? "Please wait..." : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
