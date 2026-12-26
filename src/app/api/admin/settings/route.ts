import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { isSuperuser } from "@/lib/roles";

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("app_role")
    .eq("id", user.id)
    .maybeSingle();

  if (!isSuperuser(profile?.app_role, user.email)) {
    return NextResponse.json(
      { error: "Only the superuser can change sign-in settings." },
      { status: 403 }
    );
  }

  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured yet." },
      { status: 500 }
    );
  }

  const body = (await request.json()) as { smsLoginEnabled?: boolean };
  const enabled = Boolean(body.smsLoginEnabled);

  const admin = createAdminClient();
  const { error } = await admin.from("app_settings").upsert({
    key: "sms_login_enabled",
    value: enabled,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    return NextResponse.json(
      { error: "Run 004_app_settings.sql in Supabase SQL Editor first." },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true, smsLoginEnabled: enabled });
}
