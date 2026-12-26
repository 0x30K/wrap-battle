"use client";

import { useEffect } from "react";
import { X, AlertTriangle, Shuffle } from "lucide-react";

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

  const confirmClass =
    tone === "green"
      ? "wb-btn-green"
      : "wb-btn-primary";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wb-confirm-title"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        className="wb-card animate-wb-pop relative w-full max-w-md rounded-3xl p-6 sm:p-7 space-y-5 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          aria-label="Close"
          className="absolute top-4 right-4 p-2 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer disabled:opacity-40"
        >
          <X className="w-5 h-5" />
        </button>

        <div
          className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center ${
            tone === "danger"
              ? "bg-red-100 text-red-700"
              : tone === "green"
              ? "bg-emerald-100 text-emerald-700"
              : "bg-amber-100 text-amber-700"
          }`}
        >
          {tone === "danger" ? (
            <AlertTriangle className="w-7 h-7" />
          ) : (
            <Shuffle className="w-7 h-7" />
          )}
        </div>

        <div className="space-y-2">
          <h3
            id="wb-confirm-title"
            className="text-2xl font-extrabold text-slate-900"
          >
            {title}
          </h3>
          <p className="text-slate-700 text-base sm:text-lg leading-relaxed">
            {message}
          </p>
        </div>

        <div className="flex flex-col-reverse sm:flex-row justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="wb-btn-secondary flex-1"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`${confirmClass} flex-1`}
          >
            {busy ? "Please wait..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
