import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import {
  isAdminOrSuperuser,
  isSuperuser,
  SUPERUSER_EMAIL,
  type AppRole,
} from "@/lib/roles";

async function getCallerAuth() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("app_role, email")
    .eq("id", user.id)
    .maybeSingle();

  const role: AppRole = isSuperuser(profile?.app_role, user.email)
    ? "superuser"
    : (profile?.app_role as AppRole) || "member";

  return { user, role };
}

export async function GET() {
  const caller = await getCallerAuth();
  if (!caller || !isAdminOrSuperuser(caller.role)) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured yet." },
      { status: 500 }
    );
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("profiles")
    .select("id, display_name, email, phone, avatar_emoji, app_role, created_at")
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ users: data ?? [] });
}

export async function POST(request: Request) {
  const caller = await getCallerAuth();
  if (!caller || !isAdminOrSuperuser(caller.role)) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json(
      {
        error:
          "Add SUPABASE_SERVICE_ROLE_KEY in Vercel Environment Variables to create users from the backend.",
      },
      { status: 500 }
    );
  }

  const body = (await request.json()) as {
    displayName?: string;
    email?: string;
    phone?: string;
    role?: AppRole;
    sendInvite?: boolean;
  };

  const displayName = (body.displayName ?? "").trim();
  const email = (body.email ?? "").trim().toLowerCase() || undefined;
  const rawPhone = (body.phone ?? "").trim();
  const phone = rawPhone
    ? rawPhone.startsWith("+")
      ? rawPhone
      : `+1${rawPhone.replace(/\D/g, "")}`
    : undefined;
  const requestedRole: AppRole =
    body.role === "admin" && caller.role === "superuser" ? "admin" : "member";

  if (!email && !phone) {
    return NextResponse.json(
      { error: "Please enter an email address or phone number." },
      { status: 400 }
    );
  }

  if (body.role === "admin" && caller.role !== "superuser") {
    return NextResponse.json(
      { error: "Only the superuser can add admins." },
      { status: 403 }
    );
  }

  const admin = createAdminClient();
  const finalRole: AppRole =
    email === SUPERUSER_EMAIL ? "superuser" : requestedRole;

  let userId: string | null = null;
  const origin = new URL(request.url).origin;

  if (email && body.sendInvite) {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      data: { display_name: displayName || email.split("@")[0] },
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
      email_confirm: Boolean(email),
      phone_confirm: Boolean(phone),
      user_metadata: {
        display_name: displayName || (email ? email.split("@")[0] : "Family Member"),
      },
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    userId = data.user.id;
  }

  if (userId) {
    await admin.from("profiles").upsert({
      id: userId,
      email: email ?? null,
      phone: phone ?? null,
      display_name: displayName || (email ? email.split("@")[0] : "Family Member"),
      app_role: finalRole,
    });
  }

  return NextResponse.json({ success: true, userId });
}

export async function PATCH(request: Request) {
  const caller = await getCallerAuth();
  if (!caller || caller.role !== "superuser") {
    return NextResponse.json(
      { error: "Only the superuser can change admin roles." },
      { status: 403 }
    );
  }
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured yet." },
      { status: 500 }
    );
  }

  const body = (await request.json()) as { userId?: string; role?: AppRole };
  if (!body.userId || (body.role !== "admin" && body.role !== "member")) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: target } = await admin
    .from("profiles")
    .select("email")
    .eq("id", body.userId)
    .maybeSingle();

  if (target?.email?.toLowerCase() === SUPERUSER_EMAIL) {
    return NextResponse.json(
      { error: "The superuser role cannot be changed." },
      { status: 400 }
    );
  }

  const { error } = await admin
    .from("profiles")
    .update({ app_role: body.role })
    .eq("id", body.userId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}

export async function DELETE(request: Request) {
  const caller = await getCallerAuth();
  if (!caller || !isAdminOrSuperuser(caller.role)) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured yet." },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId");
  if (!userId) {
    return NextResponse.json({ error: "Missing userId." }, { status: 400 });
  }
  if (userId === caller.user.id) {
    return NextResponse.json(
      { error: "You cannot remove your own account." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: target } = await admin
    .from("profiles")
    .select("app_role, email")
    .eq("id", userId)
    .maybeSingle();

  if (target?.email?.toLowerCase() === SUPERUSER_EMAIL) {
    return NextResponse.json(
      { error: "The superuser account cannot be removed." },
      { status: 400 }
    );
  }

  if (target?.app_role === "admin" && caller.role !== "superuser") {
    return NextResponse.json(
      { error: "Only the superuser can remove an admin." },
      { status: 403 }
    );
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
