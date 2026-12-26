export const FESTIVE_AVATARS = [
  "🎄",
  "🎅",
  "🤶",
  "⛄",
  "🦌",
  "🎁",
  "🔔",
  "⭐",
  "🍪",
  "🧦",
  "🕯️",
  "❄️",
] as const;

export function formatFriendlyDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "Date not set yet";
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function normalizeUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return false;
  if (key.includes("YOUR_SUPABASE_PUBLISHABLE_KEY_HERE")) return false;
  return true;
}
