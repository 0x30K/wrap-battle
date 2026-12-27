import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/format";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "App is not configured yet." },
      { status: 500 }
    );
  }

  const body = (await request.json()) as {
    displayName?: string;
    email?: string;
    phone?: string;
    note?: string;
  };

  const displayName = (body.displayName ?? "").trim();
  const email = (body.email ?? "").trim().toLowerCase();
  const rawPhone = (body.phone ?? "").trim();
  const phone = rawPhone
    ? rawPhone.startsWith("+")
      ? rawPhone
      : `+1${rawPhone.replace(/\D/g, "")}`
    : null;
  const note = (body.note ?? "").trim() || null;

  if (!displayName) {
    return NextResponse.json(
      { error: "Please enter your name." },
      { status: 400 }
    );
  }
  if (!email || !email.includes("@")) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 }
    );
  }

  // Use admin client if configured to check for duplicate existing accounts cleanly
  const db = isAdminConfigured() ? createAdminClient() : await createClient();

  if (isAdminConfigured()) {
    const { data: existingProfile } = await db
      .from("profiles")
      .select("id")
      .ilike("email", email)
      .maybeSingle();

    if (existingProfile) {
      return NextResponse.json(
        {
          error:
            "That email is already approved! Switch to Email Link or Password to sign in.",
        },
        { status: 409 }
      );
    }
  }

  const { error } = await db.from("signup_requests").insert({
    display_name: displayName,
    email,
    phone,
    note,
    status: "pending",
  });

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({
        success: true,
        alreadyPending: true,
      });
    }
    if (error.code === "42P01") {
      return NextResponse.json(
        {
          error:
            "Sign-up requests aren't enabled yet. Please ask the organizer to add you.",
        },
        { status: 500 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
