import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/format";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ smsLoginEnabled: false });
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "sms_login_enabled")
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json({ smsLoginEnabled: false });
    }

    return NextResponse.json({ smsLoginEnabled: data.value === true });
  } catch {
    return NextResponse.json({ smsLoginEnabled: false });
  }
}
