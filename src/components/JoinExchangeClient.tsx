"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { FESTIVE_AVATARS } from "@/lib/format";
import { ArrowRight, AlertCircle } from "lucide-react";

interface JoinExchangeClientProps {
  inviteCode: string;
  defaultDisplayName: string;
}

export function JoinExchangeClient({
  inviteCode,
  defaultDisplayName,
}: JoinExchangeClientProps) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(defaultDisplayName);
  const [avatar, setAvatar] = useState<string>(FESTIVE_AVATARS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!displayName.trim()) {
      setError("Please type your name so the family knows it's you.");
      return;
    }

    setBusy(true);
    const supabase = createClient();
    const { data: exchangeId, error: rpcError } = await supabase.rpc(
      "join_exchange_by_code",
      {
        p_invite_code: inviteCode,
        p_display_name: displayName.trim(),
        p_avatar_emoji: avatar,
      }
    );
    setBusy(false);

    if (rpcError || !exchangeId) {
      setError(rpcError?.message ?? "Could not join this exchange.");
      return;
    }

    router.push(`/exchange/${exchangeId}`);
    router.refresh();
  }

  return (
    <form onSubmit={handleJoin} className="space-y-4">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 bg-red-50 border-2 border-red-300 text-red-900 rounded-2xl p-4 font-bold"
        >
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div>
        <label htmlFor="join-name" className="wb-label">
          What should we call you? *
        </label>
        <input
          id="join-name"
          type="text"
          className="wb-input"
          placeholder="Example: Grandma Rose or Uncle Dan"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          required
        />
      </div>

      <div>
        <span className="wb-label">Pick a Fun Holiday Icon</span>
        <div className="grid grid-cols-6 gap-2">
          {FESTIVE_AVATARS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => setAvatar(emoji)}
              className={`min-h-[48px] text-2xl rounded-xl border-2 transition cursor-pointer ${
                avatar === emoji
                  ? "bg-amber-100 border-amber-500 scale-105 shadow-sm"
                  : "bg-white border-slate-200 hover:border-slate-400"
              }`}
              aria-label={`Choose ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>

      <button type="submit" disabled={busy} className="wb-btn-green w-full text-xl">
        <span>{busy ? "Joining..." : "Join the Gift Exchange"}</span>
        <ArrowRight className="w-6 h-6" />
      </button>
    </form>
  );
}
