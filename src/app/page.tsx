import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/format";
import { SetupNotice } from "@/components/SetupNotice";
import { BrandHeader } from "@/components/BrandHeader";
import { HomeHub } from "@/components/HomeHub";
import type { Exchange } from "@/lib/types";

export default async function HomePage() {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [profileRes, exchangesRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("exchanges")
      .select("*")
      .order("created_at", { ascending: false }),
  ]);

  const defaultDisplayName =
    profileRes.data?.display_name ||
    user.email?.split("@")[0] ||
    "Family Member";
  const exchanges = (exchangesRes.data as Exchange[] | null) ?? [];

  return (
    <div className="min-h-screen">
      <BrandHeader userName={defaultDisplayName} />
      <HomeHub
        userId={user.id}
        defaultDisplayName={defaultDisplayName}
        exchanges={exchanges}
      />
    </div>
  );
}
