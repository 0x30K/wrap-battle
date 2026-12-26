export type AppRole = "superuser" | "admin" | "member";

export const SUPERUSER_EMAIL = "breshaun.black@gmail.com";

export function isAdminOrSuperuser(role: string | null | undefined): boolean {
  return role === "admin" || role === "superuser";
}

export function isSuperuser(
  role: string | null | undefined,
  email?: string | null
): boolean {
  return (
    role === "superuser" ||
    (email ?? "").trim().toLowerCase() === SUPERUSER_EMAIL
  );
}
