import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { isSuperuser, SUPERUSER_EMAIL } from "@/lib/roles";

async function requireSuperuser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("app_role")
    .eq("id", user.id)
    .maybeSingle();

  if (!isSuperuser(profile?.app_role, user.email)) return null;
  return user;
}

export async function GET() {
  const caller = await requireSuperuser();
  if (!caller) {
    return NextResponse.json(
      { error: "Only the superuser can manage sign-up requests." },
      { status: 403 }
    );
  }
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured yet." },
      { status: 500 }
    );
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("signup_requests")
    .select("id, display_name, email, phone, note, status, created_at, reviewed_at")
    .eq("status", "pending")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: "Run 006_signup_requests.sql in Supabase SQL Editor first." },
      { status: 500 }
    );
  }

  return NextResponse.json({ requests: data ?? [] });
}

export async function POST(request: Request) {
  const caller = await requireSuperuser();
  if (!caller) {
    return NextResponse.json(
      { error: "Only the superuser can approve sign-ups." },
      { status: 403 }
    );
  }
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured yet." },
      { status: 500 }
    );
  }

  const body = (await request.json()) as { id?: string; sendInvite?: boolean };
  if (!body.id) {
    return NextResponse.json({ error: "Missing request id." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: reqRow, error: fetchError } = await admin
    .from("signup_requests")
    .select("*")
    .eq("id", body.id)
    .maybeSingle();

  if (fetchError || !reqRow) {
    return NextResponse.json({ error: "Request not found." }, { status: 404 });
  }

  const email = String(reqRow.email).trim().toLowerCase();
  const displayName = String(reqRow.display_name).trim();
  const phone = reqRow.phone ? String(reqRow.phone).trim() : undefined;
  const origin = new URL(request.url).origin;

  let userId: string | null = null;

  if (body.sendInvite !== false) {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      data: { display_name: displayName },
      redirectTo: `${origin}/auth/callback?next=/`,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    userId = data.user.id;
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      phone,
      email_confirm: true,
      phone_confirm: Boolean(phone),
      user_metadata: { display_name: displayName },
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    userId = data.user.id;
  }

  if (userId) {
    await admin.from("profiles").upsert({
      id: userId,
      email,
      phone: phone ?? null,
      display_name: displayName,
      app_role: email === SUPERUSER_EMAIL ? "superuser" : "member",
    });
  }

  await admin
    .from("signup_requests")
    .update({ status: "approved", reviewed_at: new Date().toISOString() })
    .eq("id", reqRow.id);

  return NextResponse.json({ success: true, userId });
}

export async function DELETE(request: Request) {
  const caller = await requireSuperuser();
  if (!caller) {
    return NextResponse.json(
      { error: "Only the superuser can reject sign-ups." },
      { status: 403 }
    );
  }
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured yet." },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing request id." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("signup_requests")
    .update({ status: "rejected", reviewed_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
