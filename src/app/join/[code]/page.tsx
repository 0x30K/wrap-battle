import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatFriendlyDate, isSupabaseConfigured } from "@/lib/format";
import { SetupNotice } from "@/components/SetupNotice";
import { JoinExchangeClient } from "@/components/JoinExchangeClient";
import type { ExchangePreview } from "@/lib/types";
import { Calendar, DollarSign, Users, ArrowRight } from "lucide-react";

export default async function JoinPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const { code } = await params;
  const cleanCode = decodeURIComponent(code).trim().toUpperCase();
  const supabase = await createClient();

  const [{ data: previews }, { data: authData }] = await Promise.all([
    supabase.rpc("get_exchange_preview", { p_invite_code: cleanCode }),
    supabase.auth.getUser(),
  ]);

  const preview = (Array.isArray(previews) ? previews[0] : previews) as
    | ExchangePreview
    | undefined;
  const user = authData.user;

  if (!preview) {
    return (
      <main className="min-h-screen flex items-center justify-center p-4">
        <div className="wb-card w-full max-w-lg rounded-3xl p-8 text-center space-y-4">
          <h1 className="text-3xl font-extrabold text-slate-900">
            Invite Code Not Found
          </h1>
          <p className="text-slate-700 text-lg">
            We couldn&apos;t find a gift exchange with code{" "}
            <strong className="tracking-widest">{cleanCode}</strong>. Please
            double-check the link your family sent you.
          </p>
          <Link href="/" className="wb-btn-primary">
            Go to Home
          </Link>
        </div>
      </main>
    );
  }

  let defaultDisplayName = "";
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name")
      .eq("id", user.id)
      .maybeSingle();
    defaultDisplayName =
      profile?.display_name || user.email?.split("@")[0] || "";
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4 py-10">
      <div className="wb-card w-full max-w-lg rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Image
            src="/images/wrap-battle-logo.png"
            alt="Wrap Battle logo"
            width={170}
            height={130}
            className="h-28 w-auto object-contain"
            priority
          />
          <span className="inline-block bg-amber-100 text-amber-900 font-extrabold text-sm px-3.5 py-1 rounded-full">
            You&apos;re Invited!
          </span>
          <h1 className="text-3xl font-extrabold text-slate-900">
            {preview.name}
          </h1>
        </div>

        <div className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-4 space-y-2.5 text-slate-800 font-bold">
          <p className="flex items-center gap-2.5">
            <Calendar className="w-5 h-5 text-red-700 shrink-0" />
            <span>{formatFriendlyDate(preview.event_date)}</span>
          </p>
          {preview.budget && (
            <p className="flex items-center gap-2.5">
              <DollarSign className="w-5 h-5 text-amber-700 shrink-0" />
              <span>Spending limit: {preview.budget}</span>
            </p>
          )}
          <p className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-emerald-700 shrink-0" />
            <span>
              {preview.member_count}{" "}
              {Number(preview.member_count) === 1 ? "person" : "people"} already in
            </span>
          </p>
        </div>

        {user ? (
          <JoinExchangeClient
            inviteCode={cleanCode}
            defaultDisplayName={defaultDisplayName}
          />
        ) : (
          <div className="space-y-3 text-center">
            <p className="text-slate-700 text-lg">
              First, sign in with just your email or phone number — no password
              needed!
            </p>
            <Link
              href={`/login?next=${encodeURIComponent(`/join/${cleanCode}`)}`}
              className="wb-btn-primary w-full text-xl"
            >
              <span>Sign In &amp; Join</span>
              <ArrowRight className="w-6 h-6" />
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
