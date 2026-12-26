import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/format";
import { isSuperuser, type AppRole } from "@/lib/roles";
import { SetupNotice } from "@/components/SetupNotice";
import { SplashLogin } from "@/components/SplashLogin";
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
    return <SplashLogin nextPath="/" />;
  }

  const [profileRes, exchangesRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, app_role")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("exchanges")
      .select("*")
      .order("created_at", { ascending: false }),
  ]);

  const appRole: AppRole = isSuperuser(profileRes.data?.app_role, user.email)
    ? "superuser"
    : (profileRes.data?.app_role as AppRole) || "member";

  const defaultDisplayName =
    profileRes.data?.display_name ||
    user.email?.split("@")[0] ||
    "Family Member";
  const exchanges = (exchangesRes.data as Exchange[] | null) ?? [];

  return (
    <div className="min-h-screen">
      <BrandHeader userName={defaultDisplayName} appRole={appRole} />
      <HomeHub
        userId={user.id}
        defaultDisplayName={defaultDisplayName}
        exchanges={exchanges}
        appRole={appRole}
      />
    </div>
  );
}
