import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/format";
import { isAdminConfigured } from "@/lib/supabase/admin";
import { isAdminOrSuperuser, isSuperuser, type AppRole } from "@/lib/roles";
import { SetupNotice } from "@/components/SetupNotice";
import { BrandHeader } from "@/components/BrandHeader";
import { AdminConsole } from "@/components/AdminConsole";

export default async function AdminPage() {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/admin");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, app_role")
    .eq("id", user.id)
    .maybeSingle();

  const role: AppRole = isSuperuser(profile?.app_role, user.email)
    ? "superuser"
    : (profile?.app_role as AppRole) || "member";

  if (!isAdminOrSuperuser(role)) {
    redirect("/");
  }

  const displayName =
    profile?.display_name || user.email?.split("@")[0] || "Admin";

  return (
    <div className="min-h-screen">
      <BrandHeader
        userName={displayName}
        backHref="/"
        backLabel="Home"
        appRole={role}
      />
      <AdminConsole
        callerId={user.id}
        callerRole={role}
        adminKeyConfigured={isAdminConfigured()}
      />
    </div>
  );
}
