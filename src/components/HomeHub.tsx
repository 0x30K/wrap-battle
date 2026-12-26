"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Exchange } from "@/lib/types";
import { formatFriendlyDate, FESTIVE_AVATARS } from "@/lib/format";
import { isAdminOrSuperuser, type AppRole } from "@/lib/roles";
import { Gift, Plus, Ticket, Calendar, ArrowRight, AlertCircle } from "lucide-react";

interface HomeHubProps {
  userId: string;
  defaultDisplayName: string;
  exchanges: Exchange[];
  appRole: AppRole;
}

export function HomeHub({
  userId,
  defaultDisplayName,
  exchanges,
  appRole,
}: HomeHubProps) {
  const canManage = isAdminOrSuperuser(appRole);
  const router = useRouter();
  const supabase = createClient();

  const [showCreate, setShowCreate] = useState(exchanges.length === 0);
  const [name, setName] = useState("");
  const [hostName, setHostName] = useState(defaultDisplayName);
  const [eventDate, setEventDate] = useState("");
  const [budget, setBudget] = useState("$40");
  const [location, setLocation] = useState("");
  const [avatar, setAvatar] = useState<string>(FESTIVE_AVATARS[0]);

  const [inviteCode, setInviteCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreateExchange(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Please give your family gift exchange a name.");
      return;
    }

    setBusy(true);
    const { data: exchange, error: createError } = await supabase
      .from("exchanges")
      .insert({
        name: name.trim(),
        host_id: userId,
        event_date: eventDate || null,
        budget: budget.trim() || null,
        location: location.trim() || null,
      })
      .select("*")
      .single();

    if (createError || !exchange) {
      setBusy(false);
      setError(createError?.message ?? "Could not create exchange.");
      return;
    }

    const { error: memberError } = await supabase.from("exchange_members").insert({
      exchange_id: exchange.id,
      user_id: userId,
      role: "host",
      display_name: hostName.trim() || defaultDisplayName || "Host",
      avatar_emoji: avatar,
    });

    setBusy(false);
    if (memberError) {
      setError(memberError.message);
      return;
    }

    router.push(`/exchange/${exchange.id}`);
    router.refresh();
  }

  function handleJoinByCode(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = inviteCode.trim().toUpperCase();
    if (!cleaned) {
      setError("Please enter the 6-character invite code from your family.");
      return;
    }
    router.push(`/join/${encodeURIComponent(cleaned)}`);
  }

  return (
    <main className="w-full max-w-4xl mx-auto px-4 pb-16 space-y-6">
      <div className="text-center text-white pt-3 pb-1">
        <h1 className="text-3xl sm:text-4xl font-extrabold drop-shadow-md">
          Your Family Gift Exchanges
        </h1>
        <p className="text-white/90 text-lg font-semibold mt-1">
          Pick an exchange below, join with a code, or start a new one.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 bg-red-50 border-2 border-red-300 text-red-900 rounded-2xl p-4 font-bold"
        >
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Existing exchanges */}
      {exchanges.length > 0 && (
        <section className="grid sm:grid-cols-2 gap-4">
          {exchanges.map((ex) => (
            <Link
              key={ex.id}
              href={`/exchange/${ex.id}`}
              className="wb-card rounded-3xl p-6 hover:-translate-y-0.5 transition flex flex-col justify-between gap-4 group"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-extrabold px-3 py-1 rounded-full bg-amber-100 text-amber-900">
                    <Gift className="w-4 h-4" />
                    {ex.is_drawn ? "Names Drawn!" : "Collecting Lists"}
                  </span>
                  {ex.host_id === userId && (
                    <span className="text-xs font-extrabold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full">
                      Host
                    </span>
                  )}
                </div>
                <h2 className="text-2xl font-extrabold text-slate-900 group-hover:text-red-700 transition">
                  {ex.name}
                </h2>
                <p className="text-slate-600 font-semibold flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-red-700" />
                  {formatFriendlyDate(ex.event_date)}
                </p>
              </div>
              <div className="inline-flex items-center gap-2 text-red-700 font-extrabold text-lg">
                Open Exchange
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition" />
              </div>
            </Link>
          ))}
        </section>
      )}

      {/* Join with a code */}
      <section className="wb-card rounded-3xl p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2.5">
          <Ticket className="w-6 h-6 text-emerald-700" />
          <h2 className="text-2xl font-extrabold text-slate-900">
            Have a Family Invite Code?
          </h2>
        </div>
        <form onSubmit={handleJoinByCode} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            className="wb-input uppercase tracking-widest font-extrabold sm:max-w-xs"
            placeholder="Example: A1B2C3"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
          />
          <button type="submit" className="wb-btn-green">
            Join Exchange
            <ArrowRight className="w-5 h-5" />
          </button>
        </form>
      </section>

      {/* Start a new exchange (Admins & Superuser only) */}
      {canManage && (
      <section className="wb-card rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Plus className="w-6 h-6 text-red-700" />
            <h2 className="text-2xl font-extrabold text-slate-900">
              Start a New Family Gift Exchange
            </h2>
          </div>
          {exchanges.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="wb-btn-secondary"
            >
              {showCreate ? "Hide Form" : "Create New"}
            </button>
          )}
        </div>

        {showCreate && (
          <form onSubmit={handleCreateExchange} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ex-name" className="wb-label">
                  Exchange Name *
                </label>
                <input
                  id="ex-name"
                  type="text"
                  className="wb-input"
                  placeholder="Example: Miller Family Christmas 2026"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="host-name" className="wb-label">
                  Your Name (shown to family) *
                </label>
                <input
                  id="host-name"
                  type="text"
                  className="wb-input"
                  placeholder="Example: Aunt Linda"
                  value={hostName}
                  onChange={(e) => setHostName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="ex-date" className="wb-label">
                  Exchange Date (optional)
                </label>
                <input
                  id="ex-date"
                  type="date"
                  className="wb-input"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="ex-budget" className="wb-label">
                  Spending Limit (optional)
                </label>
                <input
                  id="ex-budget"
                  type="text"
                  className="wb-input"
                  placeholder="$40"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="ex-location" className="wb-label">
                  Location (optional)
                </label>
                <input
                  id="ex-location"
                  type="text"
                  className="wb-input"
                  placeholder="Grandma's House"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="ex-avatar" className="wb-label">
                  Pick a Fun Icon
                </label>
                <select
                  id="ex-avatar"
                  className="wb-input"
                  value={avatar}
                  onChange={(e) => setAvatar(e.target.value)}
                >
                  {FESTIVE_AVATARS.map((emoji) => (
                    <option key={emoji} value={emoji}>
                      {emoji}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button type="submit" disabled={busy} className="wb-btn-primary">
              <Gift className="w-5 h-5" />
              {busy ? "Creating..." : "Create Our Gift Exchange"}
            </button>
          </form>
        )}
      </section>
      )}
    </main>
  );
}
