"use client";

import { useState, useEffect, useCallback } from "react";
import type { Profile } from "@/lib/types";
import type { AppRole } from "@/lib/roles";
import { MusicPlaylistManager } from "@/components/MusicPlaylistManager";
import { ConfirmModal } from "@/components/ConfirmModal";
import {
  Shield,
  Crown,
  UserPlus,
  Mail,
  Trash2,
  Copy,
  Check,
  CheckCircle2,
  AlertCircle,
  Users,
  KeyRound,
  Smartphone,
} from "lucide-react";

interface SignupRequestRow {
  id: string;
  display_name: string;
  email: string;
  phone: string | null;
  note: string | null;
  status: string;
  created_at: string;
}

interface AdminConsoleProps {
  callerId: string;
  callerRole: AppRole;
  adminKeyConfigured: boolean;
}

export function AdminConsole({
  callerId,
  callerRole,
  adminKeyConfigured,
}: AdminConsoleProps) {
  const isSuper = callerRole === "superuser";

  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copiedLogin, setCopiedLogin] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [pendingDelete, setPendingDelete] = useState<Profile | null>(null);
  const [smsLoginEnabled, setSmsLoginEnabled] = useState(false);
  const [signupRequests, setSignupRequests] = useState<SignupRequestRow[]>([]);
  const [pendingReject, setPendingReject] = useState<SignupRequestRow | null>(null);

  // Add user form
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [newRole, setNewRole] = useState<"member" | "admin">("member");
  const [sendInvite, setSendInvite] = useState(true);

  const showMessage = (type: "ok" | "err", text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 6000);
  };

  const loadUsers = useCallback(async () => {
    if (!adminKeyConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users");
      const json = (await res.json()) as { users?: Profile[]; error?: string };
      if (!res.ok) {
        showMessage("err", json.error || "Could not load users.");
      } else {
        setUsers(json.users ?? []);
      }
    } catch {
      showMessage("err", "Network error loading users.");
    }
    setLoading(false);
  }, [adminKeyConfigured]);

  const loadSignupRequests = useCallback(async () => {
    if (!isSuper || !adminKeyConfigured) return;
    try {
      const res = await fetch("/api/admin/signup-requests");
      const json = (await res.json()) as { requests?: SignupRequestRow[] };
      if (res.ok && Array.isArray(json.requests)) {
        setSignupRequests(json.requests);
      }
    } catch {
      // Ignore if migration 006 hasn't been run yet
    }
  }, [isSuper, adminKeyConfigured]);

  useEffect(() => {
    loadUsers();
    loadSignupRequests();
    if (isSuper) {
      fetch("/api/settings")
        .then((res) => res.json())
        .then((json: { smsLoginEnabled?: boolean }) => {
          setSmsLoginEnabled(Boolean(json.smsLoginEnabled));
        })
        .catch(() => {});
    }
  }, [loadUsers, loadSignupRequests, isSuper]);

  async function handleApproveRequest(req: SignupRequestRow, sendInvite: boolean) {
    setBusy(true);
    const res = await fetch("/api/admin/signup-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: req.id, sendInvite }),
    });
    const json = (await res.json()) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      showMessage("err", json.error || "Could not approve request.");
      return;
    }
    showMessage(
      "ok",
      sendInvite
        ? `Approved ${req.display_name} and emailed them a sign-in link!`
        : `Approved ${req.display_name}! They can now sign in on the main page.`
    );
    await Promise.all([loadSignupRequests(), loadUsers()]);
  }

  async function confirmRejectRequest() {
    if (!pendingReject) return;
    setBusy(true);
    const res = await fetch(
      `/api/admin/signup-requests?id=${encodeURIComponent(pendingReject.id)}`,
      { method: "DELETE" }
    );
    const json = (await res.json()) as { error?: string };
    setBusy(false);
    setPendingReject(null);
    if (!res.ok) {
      showMessage("err", json.error || "Could not reject request.");
      return;
    }
    showMessage("ok", "Request dismissed.");
    await loadSignupRequests();
  }

  async function handleToggleSmsLogin() {
    const next = !smsLoginEnabled;
    setBusy(true);
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ smsLoginEnabled: next }),
    });
    const json = (await res.json()) as { error?: string; smsLoginEnabled?: boolean };
    setBusy(false);
    if (!res.ok) {
      showMessage("err", json.error || "Could not update SMS setting.");
      return;
    }
    setSmsLoginEnabled(Boolean(json.smsLoginEnabled));
    showMessage(
      "ok",
      next
        ? "Text message (SMS) login is now ON on the login page."
        : "Text message (SMS) login is now OFF (email only)."
    );
  }

  async function handleAddUser(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() && !phone.trim()) {
      showMessage("err", "Please enter an email address or phone number.");
      return;
    }
    setBusy(true);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName,
        email,
        phone,
        role: isSuper ? newRole : "member",
        sendInvite,
      }),
    });
    const json = (await res.json()) as { error?: string };
    setBusy(false);

    if (!res.ok) {
      showMessage("err", json.error || "Could not add user.");
      return;
    }

    setDisplayName("");
    setEmail("");
    setPhone("");
    setNewRole("member");
    showMessage(
      "ok",
      sendInvite && email.trim()
        ? "User added and invite email sent!"
        : "User added! They can now sign in on the main login page."
    );
    await loadUsers();
  }

  async function handleSendMagicLink(target: Profile) {
    if (!target.email) {
      showMessage("err", "This person does not have an email address saved.");
      return;
    }
    setBusy(true);
    const res = await fetch("/api/admin/send-magic-link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: target.email }),
    });
    const json = (await res.json()) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      showMessage("err", json.error || "Could not send sign-in link.");
      return;
    }
    showMessage("ok", `Sent a magic sign-in link to ${target.email}!`);
  }

  async function handleToggleRole(target: Profile) {
    const nextRole = target.app_role === "admin" ? "member" : "admin";
    setBusy(true);
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: target.id, role: nextRole }),
    });
    const json = (await res.json()) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      showMessage("err", json.error || "Could not update role.");
      return;
    }
    showMessage(
      "ok",
      nextRole === "admin"
        ? `${target.display_name || target.email} is now an Admin.`
        : `${target.display_name || target.email} is now a regular family member.`
    );
    await loadUsers();
  }

  function handleDeleteUser(target: Profile) {
    setPendingDelete(target);
  }

  async function confirmDeleteUser() {
    if (!pendingDelete) return;
    setBusy(true);
    const res = await fetch(
      `/api/admin/users?userId=${encodeURIComponent(pendingDelete.id)}`,
      { method: "DELETE" }
    );
    const json = (await res.json()) as { error?: string };
    setBusy(false);
    setPendingDelete(null);
    if (!res.ok) {
      showMessage("err", json.error || "Could not remove user.");
      return;
    }
    showMessage("ok", "User removed.");
    await loadUsers();
  }

  async function handleCopyLoginPage() {
    const url = `${window.location.origin}/login`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLogin(true);
      showMessage("ok", "Login page link copied! Share it with your family.");
      window.setTimeout(() => setCopiedLogin(false), 3000);
    } catch {
      showMessage("err", `Copy this link: ${url}`);
    }
  }

  return (
    <main className="w-full max-w-5xl mx-auto px-4 pb-16 space-y-5">
      <div className="text-center text-white pt-2 pb-1">
        <div className="inline-flex items-center gap-2 bg-amber-400/20 border border-amber-300/40 text-amber-100 px-4 py-1 rounded-full text-sm font-extrabold mb-2">
          {isSuper ? (
            <>
              <Crown className="w-4 h-4" />
              <span>Superuser Console</span>
            </>
          ) : (
            <>
              <Shield className="w-4 h-4" />
              <span>Admin Console</span>
            </>
          )}
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold drop-shadow-md">
          Manage Family &amp; Access
        </h1>
        <p className="text-white/90 text-lg font-semibold mt-1">
          Only people added here can receive a Magic Link and sign in.
        </p>
      </div>

      {!adminKeyConfigured && (
        <div className="wb-card rounded-3xl p-6 border-amber-400 bg-amber-50 space-y-2">
          <div className="flex items-center gap-2 text-amber-900 font-extrabold text-xl">
            <KeyRound className="w-6 h-6" />
            <span>One quick Vercel setting needed</span>
          </div>
          <p className="text-amber-950 text-base">
            To create, remove, and invite users from this page, add{" "}
            <code className="bg-white px-2 py-0.5 rounded border font-bold text-sm">
              SUPABASE_SERVICE_ROLE_KEY
            </code>{" "}
            in Vercel → Environment Variables (<strong>Secret</strong>, NOT{" "}
            <code>NEXT_PUBLIC_</code>) and redeploy. Also run{" "}
            <code className="bg-white px-2 py-0.5 rounded border font-bold text-sm">
              002_roles_and_invite_only.sql
            </code>{" "}
            in Supabase SQL Editor.
          </p>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className={`flex items-center gap-3 p-4 rounded-2xl border-2 font-bold text-base shadow-lg ${
            notice.type === "ok"
              ? "bg-emerald-50 border-emerald-400 text-emerald-950"
              : "bg-red-50 border-red-400 text-red-950"
          }`}
        >
          {notice.type === "ok" ? (
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-6 h-6 text-red-600 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Pending Sign-Up Requests (Superuser only) */}
      {isSuper && signupRequests.length > 0 && (
        <section className="wb-card rounded-3xl p-6 sm:p-8 space-y-4 border-amber-400">
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-6 h-6 text-amber-700" />
            <h2 className="text-2xl font-extrabold text-slate-900">
              Pending Sign-Up Requests ({signupRequests.length})
            </h2>
          </div>
          <p className="text-slate-600 text-base">
            These people asked to join Wrap Battle. They cannot sign in until you
            approve them.
          </p>
          <ul className="divide-y divide-amber-200 border-2 border-amber-300 rounded-2xl bg-amber-50/70 overflow-hidden">
            {signupRequests.map((req) => (
              <li
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="space-y-0.5">
                  <p className="font-extrabold text-slate-900 text-lg">
                    {req.display_name}
                  </p>
                  <p className="text-sm text-slate-700 font-semibold">
                    {[req.email, req.phone].filter(Boolean).join(" · ")}
                  </p>
                  {req.note && (
                    <p className="text-sm text-slate-600 italic">
                      &ldquo;{req.note}&rdquo;
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleApproveRequest(req, true)}
                    disabled={busy}
                    className="wb-btn-green min-h-[42px] py-2 px-3.5 text-sm"
                  >
                    <Mail className="w-4 h-4" />
                    Approve &amp; Email Link
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApproveRequest(req, false)}
                    disabled={busy}
                    className="wb-btn-secondary min-h-[42px] py-2 px-3.5 text-sm"
                  >
                    <Check className="w-4 h-4 text-emerald-700" />
                    Approve Only
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingReject(req)}
                    disabled={busy}
                    className="wb-btn-secondary min-h-[42px] py-2 px-3.5 text-sm text-red-700 border-red-200 hover:bg-red-50"
                  >
                    Reject
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Share Login Page Card */}
      <section className="wb-card rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">
            Send the Login Page to Family
          </h2>
          <p className="text-slate-600 text-base">
            Once added below, family members just tap this link and enter their
            email or phone number.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopyLoginPage}
          className="wb-btn-secondary shrink-0"
        >
          {copiedLogin ? (
            <>
              <Check className="w-5 h-5 text-emerald-600" />
              Copied Login Link!
            </>
          ) : (
            <>
              <Copy className="w-5 h-5" />
              Copy Login Page Link
            </>
          )}
        </button>
      </section>

      {/* Add User / Admin Form */}
      <section className="wb-card rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2.5">
          <UserPlus className="w-6 h-6 text-emerald-700" />
          <h2 className="text-2xl font-extrabold text-slate-900">
            {isSuper ? "Add a Family Member or Admin" : "Add a Family Member"}
          </h2>
        </div>

        <form onSubmit={handleAddUser} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="adm-name" className="wb-label">
                Name *
              </label>
              <input
                id="adm-name"
                type="text"
                className="wb-input"
                placeholder="Example: Grandma Rose"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </div>

            {isSuper && (
              <div>
                <label htmlFor="adm-role" className="wb-label">
                  Access Level
                </label>
                <select
                  id="adm-role"
                  className="wb-input"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as "member" | "admin")}
                >
                  <option value="member">Family Member</option>
                  <option value="admin">Admin (can manage exchanges &amp; users)</option>
                </select>
              </div>
            )}

            <div>
              <label htmlFor="adm-email" className="wb-label">
                Email Address
              </label>
              <input
                id="adm-email"
                type="email"
                className="wb-input"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="adm-phone" className="wb-label">
                Cell Phone (optional)
              </label>
              <input
                id="adm-phone"
                type="tel"
                className="wb-input"
                placeholder="(555) 123-4567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>

          <label className="flex items-center gap-3 font-bold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              className="w-5 h-5 accent-emerald-700"
              checked={sendInvite}
              onChange={(e) => setSendInvite(e.target.checked)}
            />
            <span>Email them a welcome sign-in link right away</span>
          </label>

          <button
            type="submit"
            disabled={busy || !adminKeyConfigured}
            className="wb-btn-green"
          >
            <UserPlus className="w-5 h-5" />
            {busy ? "Adding..." : "Add Authorized User"}
          </button>
        </form>
      </section>

      {/* Authorized Users List */}
      <section className="wb-card rounded-3xl p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2.5">
          <Users className="w-6 h-6 text-red-700" />
          <h2 className="text-2xl font-extrabold text-slate-900">
            Authorized People ({users.length})
          </h2>
        </div>

        {loading ? (
          <p className="text-slate-600 font-bold py-6 text-center">
            Loading family list...
          </p>
        ) : users.length === 0 ? (
          <div className="bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl p-8 text-center text-slate-600 font-bold">
            No users loaded yet.
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 border-2 border-slate-200 rounded-2xl bg-white overflow-hidden">
            {users.map((u) => {
              const role = u.app_role ?? "member";
              const isSelf = u.id === callerId;
              const isTargetSuper = role === "superuser";
              const canDelete =
                !isSelf && !isTargetSuper && (isSuper || role === "member");

              return (
                <li
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div className="space-y-0.5">
                    <p className="font-extrabold text-slate-900 text-lg flex flex-wrap items-center gap-2">
                      <span>{u.display_name || u.email || "Family Member"}</span>
                      {role === "superuser" && (
                        <span className="inline-flex items-center gap-1 text-xs bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full">
                          <Crown className="w-3 h-3" /> Superuser
                        </span>
                      )}
                      {role === "admin" && (
                        <span className="inline-flex items-center gap-1 text-xs bg-indigo-100 text-indigo-900 px-2.5 py-0.5 rounded-full">
                          <Shield className="w-3 h-3" /> Admin
                        </span>
                      )}
                      {isSelf && (
                        <span className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">
                          You
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-slate-600 font-semibold">
                      {[u.email, u.phone].filter(Boolean).join(" · ") || "No contact"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {u.email && (
                      <button
                        type="button"
                        onClick={() => handleSendMagicLink(u)}
                        disabled={busy}
                        className="wb-btn-secondary min-h-[42px] py-2 px-3 text-sm"
                      >
                        <Mail className="w-4 h-4" />
                        Send Link
                      </button>
                    )}

                    {isSuper && !isTargetSuper && (
                      <button
                        type="button"
                        onClick={() => handleToggleRole(u)}
                        disabled={busy}
                        className="wb-btn-secondary min-h-[42px] py-2 px-3 text-sm"
                      >
                        <Shield className="w-4 h-4" />
                        {role === "admin" ? "Remove Admin" : "Make Admin"}
                      </button>
                    )}

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeleteUser(u)}
                        disabled={busy}
                        className="wb-btn-secondary min-h-[42px] py-2 px-3 text-sm text-red-700 border-red-200 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                        Remove
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Superuser Sign-In Settings */}
      {isSuper && (
        <section className="wb-card rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-red-700" />
              Text Message (SMS) Login
            </h2>
            <p className="text-slate-600 text-base">
              Keep this <strong>OFF</strong> until you connect an SMS provider (like
              Twilio) in Supabase Auth. When OFF, the login screen only shows Email
              Link so family members don&apos;t hit an error.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={smsLoginEnabled}
            onClick={handleToggleSmsLogin}
            disabled={busy || !adminKeyConfigured}
            className={`relative inline-flex items-center gap-2.5 min-h-[48px] px-5 rounded-full font-extrabold text-base border-2 transition cursor-pointer shrink-0 disabled:opacity-50 ${
              smsLoginEnabled
                ? "bg-emerald-700 border-emerald-800 text-white"
                : "bg-slate-200 border-slate-300 text-slate-800"
            }`}
          >
            <span
              className={`w-3.5 h-3.5 rounded-full ${
                smsLoginEnabled ? "bg-amber-300" : "bg-slate-500"
              }`}
            />
            <span>{smsLoginEnabled ? "SMS Enabled" : "SMS Disabled"}</span>
          </button>
        </section>
      )}

      {/* Background Music Playlist Manager */}
      <MusicPlaylistManager adminKeyConfigured={adminKeyConfigured} />

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title={`Remove ${pendingDelete?.display_name || pendingDelete?.email || "User"}?`}
        message="They will no longer be able to sign in to Wrap Battle."
        confirmLabel="Yes, Remove"
        tone="danger"
        busy={busy}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDeleteUser}
      />

      <ConfirmModal
        open={Boolean(pendingReject)}
        title={`Reject ${pendingReject?.display_name || "Request"}?`}
        message="This request will be dismissed and they will not be able to sign in."
        confirmLabel="Yes, Reject"
        tone="danger"
        busy={busy}
        onCancel={() => setPendingReject(null)}
        onConfirm={confirmRejectRequest}
      />
    </main>
  );
}
