import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/format";
import { isSuperuser, type AppRole } from "@/lib/roles";
import { SetupNotice } from "@/components/SetupNotice";
import { BrandHeader } from "@/components/BrandHeader";
import { ExchangeDashboard } from "@/components/ExchangeDashboard";
import type {
  Exchange,
  ExchangeMember,
  Exclusion,
  WishlistItem,
  GiftClaim,
  Assignment,
} from "@/lib/types";

export default async function ExchangePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const { id: exchangeId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/exchange/${exchangeId}`)}`);
  }

  const [exRes, memRes, excRes, itemRes, claimRes, assignRes, profileRes] =
    await Promise.all([
      supabase.from("exchanges").select("*").eq("id", exchangeId).maybeSingle(),
      supabase
        .from("exchange_members")
        .select("*")
        .eq("exchange_id", exchangeId)
        .order("created_at", { ascending: true }),
      supabase
        .from("exclusions")
        .select("*")
        .eq("exchange_id", exchangeId)
        .order("created_at", { ascending: true }),
      supabase
        .from("wishlist_items")
        .select("*")
        .eq("exchange_id", exchangeId)
        .order("created_at", { ascending: false }),
      supabase.from("gift_claims").select("*").eq("exchange_id", exchangeId),
      supabase
        .from("assignments")
        .select("*")
        .eq("exchange_id", exchangeId)
        .eq("giver_user_id", user.id)
        .maybeSingle(),
      supabase
        .from("profiles")
        .select("display_name, app_role")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

  const appRole: AppRole = isSuperuser(profileRes.data?.app_role, user.email)
    ? "superuser"
    : (profileRes.data?.app_role as AppRole) || "member";

  const exchange = exRes.data as Exchange | null;
  if (!exchange) {
    return (
      <div className="min-h-screen">
        <BrandHeader
          userName={profileRes.data?.display_name ?? user.email?.split("@")[0]}
          backHref="/"
        />
        <main className="max-w-lg mx-auto px-4 pt-10">
          <div className="wb-card rounded-3xl p-8 text-center space-y-4">
            <h1 className="text-2xl font-extrabold text-slate-900">
              We couldn&apos;t find that exchange
            </h1>
            <p className="text-slate-700 text-lg">
              You may need to join it with an invite link first.
            </p>
            <Link href="/" className="wb-btn-primary">
              Back to Home
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const members = (memRes.data as ExchangeMember[] | null) ?? [];
  const myMember = members.find((m) => m.user_id === user.id);
  const displayName =
    myMember?.display_name ||
    profileRes.data?.display_name ||
    user.email?.split("@")[0] ||
    "Family Member";

  return (
    <div className="min-h-screen">
      <BrandHeader userName={displayName} backHref="/" appRole={appRole} />
      <ExchangeDashboard
        exchangeId={exchangeId}
        currentUserId={user.id}
        initialExchange={exchange}
        initialMembers={members}
        initialExclusions={(excRes.data as Exclusion[] | null) ?? []}
        initialItems={(itemRes.data as WishlistItem[] | null) ?? []}
        initialClaims={(claimRes.data as GiftClaim[] | null) ?? []}
        initialAssignment={(assignRes.data as Assignment | null) ?? null}
      />
    </div>
  );
}
