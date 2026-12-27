"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type {
  Exchange,
  ExchangeMember,
  Exclusion,
  WishlistItem,
  GiftClaim,
  Assignment,
} from "@/lib/types";
import { formatFriendlyDate, normalizeUrl, FESTIVE_AVATARS } from "@/lib/format";
import { ConfirmModal } from "@/components/ConfirmModal";
import {
  Calendar,
  Clock,
  MapPin,
  DollarSign,
  Gift,
  Heart,
  Users,
  Settings,
  Home,
  Copy,
  Check,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  ExternalLink,
  Shuffle,
  RotateCcw,
  UserPlus,
  Ban,
  Sparkles,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

type TabKey = "home" | "my-list" | "family" | "host";

interface ExchangeDashboardProps {
  exchangeId: string;
  currentUserId: string;
  initialExchange: Exchange;
  initialMembers: ExchangeMember[];
  initialExclusions: Exclusion[];
  initialItems: WishlistItem[];
  initialClaims: GiftClaim[];
  initialAssignment: Assignment | null;
}

export function ExchangeDashboard({
  exchangeId,
  currentUserId,
  initialExchange,
  initialMembers,
  initialExclusions,
  initialItems,
  initialClaims,
  initialAssignment,
}: ExchangeDashboardProps) {
  const router = useRouter();
  const supabase = createClient();

  const [tab, setTab] = useState<TabKey>("home");
  const [exchange, setExchange] = useState<Exchange>(initialExchange);
  const [members, setMembers] = useState<ExchangeMember[]>(initialMembers);
  const [exclusions, setExclusions] = useState<Exclusion[]>(initialExclusions);
  const [items, setItems] = useState<WishlistItem[]>(initialItems);
  const [claims, setClaims] = useState<GiftClaim[]>(initialClaims);
  const [assignment, setAssignment] = useState<Assignment | null>(initialAssignment);

  const [revealMatch, setRevealMatch] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    tone: "primary" | "danger" | "green";
    action: () => Promise<void>;
  } | null>(null);

  // Add wishlist item form
  const [itemTitle, setItemTitle] = useState("");
  const [itemUrl, setItemUrl] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemNotes, setItemNotes] = useState("");
  const [itemPriority, setItemPriority] = useState<"love" | "like" | "any">("love");

  // Host: edit event form
  const [editName, setEditName] = useState(initialExchange.name);
  const [editDate, setEditDate] = useState(initialExchange.event_date ?? "");
  const [editTime, setEditTime] = useState(initialExchange.event_time ?? "");
  const [editLocation, setEditLocation] = useState(initialExchange.location ?? "");
  const [editBudget, setEditBudget] = useState(initialExchange.budget ?? "");
  const [editNotes, setEditNotes] = useState(initialExchange.notes ?? "");

  // Host: add family member form
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberPhone, setNewMemberPhone] = useState("");
  const [newMemberAvatar, setNewMemberAvatar] = useState<string>(FESTIVE_AVATARS[0]);

  // Host: exclusion form
  const [excludeA, setExcludeA] = useState("");
  const [excludeB, setExcludeB] = useState("");

  const isHost = exchange.host_id === currentUserId;
  const myMember = members.find((m) => m.user_id === currentUserId) ?? null;
  const myReceiver = assignment
    ? members.find((m) => m.id === assignment.receiver_member_id) ?? null
    : null;

  const showMessage = (type: "ok" | "err", text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  };

  const refreshData = useCallback(async () => {
    const [exRes, memRes, excRes, itemRes, claimRes, assignRes] = await Promise.all([
      supabase.from("exchanges").select("*").eq("id", exchangeId).single(),
      supabase
        .from("exchange_members")
        .select("*")
        .eq("exchange_id", exchangeId)
        .order("created_at", { ascending: true }),
      supabase
        .from("exclusions")
        .select("*")
        .eq("exchange_id", exchangeId)
        .order("created_at", { ascending: true }),
      supabase
        .from("wishlist_items")
        .select("*")
        .eq("exchange_id", exchangeId)
        .order("created_at", { ascending: false }),
      supabase.from("gift_claims").select("*").eq("exchange_id", exchangeId),
      supabase
        .from("assignments")
        .select("*")
        .eq("exchange_id", exchangeId)
        .eq("giver_user_id", currentUserId)
        .maybeSingle(),
    ]);

    if (exRes.data) setExchange(exRes.data as Exchange);
    if (memRes.data) setMembers(memRes.data as ExchangeMember[]);
    if (excRes.data) setExclusions(excRes.data as Exclusion[]);
    if (itemRes.data) setItems(itemRes.data as WishlistItem[]);
    if (claimRes.data) setClaims(claimRes.data as GiftClaim[]);
    setAssignment((assignRes.data as Assignment | null) ?? null);
  }, [supabase, exchangeId, currentUserId]);

  const inviteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/join/${exchange.invite_code}`
      : `/join/${exchange.invite_code}`;

  async function copyInviteLink() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      showMessage("ok", "Invite link copied! Paste it into a text or email for your family.");
      window.setTimeout(() => setCopiedInvite(false), 3000);
    } catch {
      showMessage("err", `Copy this link to share: ${inviteUrl}`);
    }
  }

  async function handleAddWishlistItem(e: React.FormEvent) {
    e.preventDefault();
    if (!itemTitle.trim()) {
      showMessage("err", "Please type the name of the gift you'd like.");
      return;
    }
    if (!myMember) {
      showMessage("err", "We couldn't find your spot in this exchange.");
      return;
    }

    setBusy(true);
    const { error } = await supabase.from("wishlist_items").insert({
      exchange_id: exchangeId,
      member_id: myMember.id,
      owner_user_id: currentUserId,
      title: itemTitle.trim(),
      url: normalizeUrl(itemUrl),
      price_note: itemPrice.trim() || null,
      notes: itemNotes.trim() || null,
      priority: itemPriority,
    });
    setBusy(false);

    if (error) {
      showMessage("err", error.message);
      return;
    }

    setItemTitle("");
    setItemUrl("");
    setItemPrice("");
    setItemNotes("");
    setItemPriority("love");
    showMessage("ok", "Added to your wishlist!");
    await refreshData();
  }

  function handleDeleteItem(itemId: string) {
    setConfirmState({
      title: "Remove Gift Idea?",
      message: "Are you sure you want to remove this item from your wishlist?",
      confirmLabel: "Yes, Remove",
      tone: "danger",
      action: async () => {
        setBusy(true);
        const { error } = await supabase.from("wishlist_items").delete().eq("id", itemId);
        setBusy(false);
        setConfirmState(null);
        if (error) {
          showMessage("err", error.message);
          return;
        }
        showMessage("ok", "Removed from your wishlist.");
        await refreshData();
      },
    });
  }

  async function handleToggleClaim(item: WishlistItem) {
    const existingClaim = claims.find((c) => c.item_id === item.id);
    setBusy(true);
    if (existingClaim) {
      if (existingClaim.claimed_by_user_id !== currentUserId) {
        setBusy(false);
        showMessage("err", "Someone else in the family already bought this gift.");
        return;
      }
      const { error } = await supabase
        .from("gift_claims")
        .delete()
        .eq("id", existingClaim.id);
      setBusy(false);
      if (error) {
        showMessage("err", error.message);
        return;
      }
      showMessage("ok", "Gift unmarked — it's open for someone else again.");
    } else {
      const { error } = await supabase.from("gift_claims").insert({
        item_id: item.id,
        exchange_id: exchangeId,
        owner_user_id: item.owner_user_id,
        owner_member_id: item.member_id,
        claimed_by_user_id: currentUserId,
      });
      setBusy(false);
      if (error) {
        showMessage("err", error.message);
        return;
      }
      showMessage(
        "ok",
        "Marked as bought! Don't worry — they cannot see this, only the rest of the family can."
      );
    }
    await refreshData();
  }

  async function handleSaveEventDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!editName.trim()) {
      showMessage("err", "Please give your gift exchange a name.");
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from("exchanges")
      .update({
        name: editName.trim(),
        event_date: editDate || null,
        event_time: editTime.trim() || null,
        location: editLocation.trim() || null,
        budget: editBudget.trim() || null,
        notes: editNotes.trim() || null,
      })
      .eq("id", exchangeId);
    setBusy(false);
    if (error) {
      showMessage("err", error.message);
      return;
    }
    showMessage("ok", "Event details saved!");
    await refreshData();
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!newMemberName.trim()) {
      showMessage("err", "Please enter the family member's name.");
      return;
    }
    if (!newMemberEmail.trim() && !newMemberPhone.trim()) {
      showMessage(
        "err",
        "Please enter an email address or phone number so they can log in."
      );
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("exchange_members").insert({
      exchange_id: exchangeId,
      role: "member",
      display_name: newMemberName.trim(),
      invite_email: newMemberEmail.trim().toLowerCase() || null,
      invite_phone: newMemberPhone.trim() || null,
      avatar_emoji: newMemberAvatar,
    });
    setBusy(false);
    if (error) {
      showMessage("err", error.message);
      return;
    }
    setNewMemberName("");
    setNewMemberEmail("");
    setNewMemberPhone("");
    showMessage("ok", `Added ${newMemberName.trim()} to the exchange!`);
    await refreshData();
  }

  function handleRemoveMember(member: ExchangeMember) {
    if (member.user_id === currentUserId) {
      showMessage("err", "As the host, you can't remove yourself.");
      return;
    }
    setConfirmState({
      title: `Remove ${member.display_name}?`,
      message: `Are you sure you want to remove ${member.display_name} from this gift exchange?`,
      confirmLabel: "Yes, Remove",
      tone: "danger",
      action: async () => {
        setBusy(true);
        const { error } = await supabase
          .from("exchange_members")
          .delete()
          .eq("id", member.id);
        setBusy(false);
        setConfirmState(null);
        if (error) {
          showMessage("err", error.message);
          return;
        }
        showMessage("ok", `Removed ${member.display_name}.`);
        await refreshData();
      },
    });
  }

  async function handleAddExclusion(e: React.FormEvent) {
    e.preventDefault();
    if (!excludeA || !excludeB || excludeA === excludeB) {
      showMessage("err", "Please pick two different family members.");
      return;
    }
    const alreadyExists = exclusions.some(
      (ex) =>
        (ex.member_a_id === excludeA && ex.member_b_id === excludeB) ||
        (ex.member_a_id === excludeB && ex.member_b_id === excludeA)
    );
    if (alreadyExists) {
      showMessage("err", "That rule is already added.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("exclusions").insert({
      exchange_id: exchangeId,
      member_a_id: excludeA,
      member_b_id: excludeB,
    });
    setBusy(false);
    if (error) {
      showMessage("err", error.message);
      return;
    }
    setExcludeA("");
    setExcludeB("");
    showMessage("ok", "Rule saved — they won't draw each other!");
    await refreshData();
  }

  async function handleRemoveExclusion(id: string) {
    setBusy(true);
    const { error } = await supabase.from("exclusions").delete().eq("id", id);
    setBusy(false);
    if (error) {
      showMessage("err", error.message);
      return;
    }
    await refreshData();
  }

  function handleDrawNames() {
    if (members.length < 2) {
      showMessage("err", "Add at least 2 people before drawing names.");
      return;
    }
    setConfirmState({
      title: exchange.is_drawn ? "Re-Draw All Names?" : "Draw Secret Santa Names?",
      message: exchange.is_drawn
        ? "Everyone will get a brand-new secret person. Your previous matches will be replaced."
        : `Ready to draw names for ${members.length} people? Nobody (not even you!) will be able to peek at everyone else's match.`,
      confirmLabel: exchange.is_drawn ? "Yes, Re-Draw" : "Yes, Draw Names!",
      tone: "green",
      action: async () => {
        setBusy(true);
        const { error } = await supabase.rpc("run_exchange_draw", {
          p_exchange_id: exchangeId,
        });
        setBusy(false);
        setConfirmState(null);
        if (error) {
          showMessage("err", error.message);
          return;
        }
        setRevealMatch(false);
        showMessage("ok", "Names are drawn! Head to Home to reveal who you got.");
        await refreshData();
        setTab("home");
      },
    });
  }

  function handleResetDraw() {
    setConfirmState({
      title: "Reset the Draw?",
      message: "This clears everyone's secret match until you draw names again.",
      confirmLabel: "Yes, Reset Draw",
      tone: "danger",
      action: async () => {
        setBusy(true);
        const { error } = await supabase.rpc("reset_exchange_draw", {
          p_exchange_id: exchangeId,
        });
        setBusy(false);
        setConfirmState(null);
        if (error) {
          showMessage("err", error.message);
          return;
        }
        setRevealMatch(false);
        showMessage("ok", "The draw has been reset.");
        await refreshData();
      },
    });
  }

  function handleDeleteExchange() {
    setConfirmState({
      title: `Delete "${exchange.name}"?`,
      message:
        "This permanently removes this exchange, all members, wishlists, and secret matches. This cannot be undone.",
      confirmLabel: "Yes, Delete",
      tone: "danger",
      action: async () => {
        setBusy(true);
        const { error } = await supabase
          .from("exchanges")
          .delete()
          .eq("id", exchangeId);
        setBusy(false);
        setConfirmState(null);
        if (error) {
          showMessage("err", error.message);
          return;
        }
        router.push("/");
        router.refresh();
      },
    });
  }

  const myItems = myMember ? items.filter((i) => i.member_id === myMember.id) : [];
  const matchItems = myReceiver
    ? items.filter((i) => i.member_id === myReceiver.id)
    : [];

  const memberNameById = (id: string) =>
    members.find((m) => m.id === id)?.display_name ?? "Family member";

  return (
    <div className="w-full max-w-5xl mx-auto px-4 pb-16 space-y-5">
      {/* Exchange Title */}
      <div className="text-center text-white pt-2 pb-1">
        <h1 className="text-3xl sm:text-4xl font-extrabold drop-shadow-md">
          {exchange.name}
        </h1>
        <p className="text-white/90 text-base sm:text-lg font-semibold mt-1">
          {members.length} {members.length === 1 ? "person" : "people"} in this exchange
          {exchange.budget ? ` · Budget: ${exchange.budget}` : ""}
        </p>
      </div>

      {/* Big, clear navigation tabs */}
      <nav
        aria-label="Exchange sections"
        className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-950/55 backdrop-blur-md p-2 rounded-2xl border border-white/20"
      >
        <TabButton
          active={tab === "home"}
          onClick={() => setTab("home")}
          icon={<Home className="w-5 h-5" />}
          label="Home"
        />
        <TabButton
          active={tab === "my-list"}
          onClick={() => setTab("my-list")}
          icon={<Gift className="w-5 h-5" />}
          label="My Wishlist"
          badge={myItems.length}
        />
        <TabButton
          active={tab === "family"}
          onClick={() => setTab("family")}
          icon={<Users className="w-5 h-5" />}
          label="My Match's List"
        />
        {isHost && (
          <TabButton
            active={tab === "host"}
            onClick={() => setTab("host")}
            icon={<Settings className="w-5 h-5" />}
            label="Host Tools"
          />
        )}
      </nav>

      {/* Friendly status banner */}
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

      {/* ==================== HOME TAB ==================== */}
      {tab === "home" && (
        <div className="space-y-5">
          {/* Big Secret Santa Reveal Card */}
          <section className="wb-card rounded-3xl p-6 sm:p-8 text-center space-y-5">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-100 text-amber-900 font-extrabold text-sm">
              <Sparkles className="w-4 h-4" />
              <span>Your Secret Santa Match</span>
            </div>

            {!exchange.is_drawn ? (
              <div className="space-y-3 py-2">
                <p className="text-5xl" aria-hidden="true">
                  🎄
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  Names haven&apos;t been drawn yet
                </h2>
                <p className="text-slate-700 text-lg max-w-xl mx-auto">
                  While we wait for everyone to join, go ahead and add a few gift ideas to
                  your wishlist!
                </p>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setTab("my-list")}
                    className="wb-btn-primary"
                  >
                    <Gift className="w-5 h-5" />
                    Add to My Wishlist
                  </button>
                  {isHost && (
                    <button
                      type="button"
                      onClick={() => setTab("host")}
                      className="wb-btn-green"
                    >
                      <Shuffle className="w-5 h-5" />
                      Set Up &amp; Draw Names
                    </button>
                  )}
                </div>
              </div>
            ) : !myReceiver ? (
              <div className="space-y-2 py-2">
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Your match isn&apos;t ready yet
                </h2>
                <p className="text-slate-700 text-lg">
                  You joined after names were drawn. Ask the host to re-draw when everyone
                  is ready!
                </p>
              </div>
            ) : revealMatch ? (
              <div className="space-y-5 py-2">
                <p className="text-slate-600 font-bold text-lg">
                  You are buying a gift for:
                </p>
                <div className="inline-flex flex-col items-center gap-2 bg-amber-50 border-4 border-amber-300 rounded-3xl px-10 py-6">
                  <span className="text-6xl" aria-hidden="true">
                    {myReceiver.avatar_emoji}
                  </span>
                  <span className="text-3xl sm:text-4xl font-extrabold text-slate-900">
                    {myReceiver.display_name}
                  </span>
                </div>
                <div className="flex flex-wrap justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setRevealMatch(true);
                      setTab("family");
                    }}
                    className="wb-btn-green"
                  >
                    <Gift className="w-5 h-5" />
                    See {myReceiver.display_name}&apos;s Wishlist
                  </button>
                  <button
                    type="button"
                    onClick={() => setRevealMatch(false)}
                    className="wb-btn-secondary"
                  >
                    <EyeOff className="w-5 h-5" />
                    Hide Name Again
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 py-2">
                <p className="text-6xl" aria-hidden="true">
                  🎁
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  Your name is ready!
                </h2>
                <p className="text-slate-700 text-lg">
                  Make sure nobody is peeking over your shoulder, then tap below.
                </p>
                <button
                  type="button"
                  onClick={() => setRevealMatch(true)}
                  className="wb-btn-primary text-xl px-8 py-4"
                >
                  <Eye className="w-6 h-6" />
                  Tap to Reveal Who I Drew
                </button>
              </div>
            )}
          </section>

          {/* Event Details Card */}
          <section className="wb-card rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-extrabold text-slate-900">Party Details</h2>
              <button
                type="button"
                onClick={copyInviteLink}
                className="wb-btn-secondary"
              >
                {copiedInvite ? (
                  <>
                    <Check className="w-5 h-5 text-emerald-600" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-5 h-5" />
                    Copy Invite Link
                  </>
                )}
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <DetailBox
                icon={<Calendar className="w-6 h-6 text-red-700" />}
                label="Date"
                value={formatFriendlyDate(exchange.event_date)}
              />
              <DetailBox
                icon={<Clock className="w-6 h-6 text-red-700" />}
                label="Time"
                value={exchange.event_time || "Time not set yet"}
              />
              <DetailBox
                icon={<MapPin className="w-6 h-6 text-emerald-700" />}
                label="Where"
                value={exchange.location || "Location not set yet"}
              />
              <DetailBox
                icon={<DollarSign className="w-6 h-6 text-amber-700" />}
                label="Spending Limit"
                value={exchange.budget || "No limit set yet"}
              />
            </div>

            {exchange.notes && (
              <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4">
                <p className="font-extrabold text-amber-900 text-sm uppercase tracking-wide mb-1">
                  Note from the Host
                </p>
                <p className="text-slate-800 text-lg whitespace-pre-wrap">
                  {exchange.notes}
                </p>
              </div>
            )}

            <div className="bg-slate-100 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-700 font-bold">
                Family Invite Code:{" "}
                <strong className="text-slate-950 tracking-widest text-xl ml-1">
                  {exchange.invite_code}
                </strong>
              </span>
              <span className="text-slate-600 text-sm font-semibold">
                Share the link so anyone can join in 1 tap.
              </span>
            </div>
          </section>
        </div>
      )}

      {/* ==================== MY WISHLIST TAB ==================== */}
      {tab === "my-list" && (
        <div className="space-y-5">
          <section className="wb-card rounded-3xl p-6 sm:p-8 space-y-5">
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900">
                Add a Gift Idea to Your List
              </h2>
              <p className="text-slate-700 text-base mt-1">
                Just type what you&apos;d like! Links, prices, and notes are all optional.
              </p>
            </div>

            <form onSubmit={handleAddWishlistItem} className="space-y-4">
              <div>
                <label htmlFor="item-title" className="wb-label">
                  What gift would you like? *
                </label>
                <input
                  id="item-title"
                  type="text"
                  className="wb-input"
                  placeholder="Example: Cozy wool slippers (Size 9) or KitchenAid mixer"
                  value={itemTitle}
                  onChange={(e) => setItemTitle(e.target.value)}
                  required
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="item-price" className="wb-label">
                    Approximate Price (optional)
                  </label>
                  <input
                    id="item-price"
                    type="text"
                    className="wb-input"
                    placeholder="Example: About $30"
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="item-priority" className="wb-label">
                    How much do you want it?
                  </label>
                  <select
                    id="item-priority"
                    className="wb-input"
                    value={itemPriority}
                    onChange={(e) =>
                      setItemPriority(e.target.value as "love" | "like" | "any")
                    }
                  >
                    <option value="love">⭐ Would love this!</option>
                    <option value="like">👍 Would really like</option>
                    <option value="any">💡 Just an idea</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="item-url" className="wb-label">
                  Website Link (optional)
                </label>
                <input
                  id="item-url"
                  type="text"
                  className="wb-input"
                  placeholder="Paste a link from Amazon, Target, etc. (optional)"
                  value={itemUrl}
                  onChange={(e) => setItemUrl(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="item-notes" className="wb-label">
                  Color, Size, or Extra Note (optional)
                </label>
                <input
                  id="item-notes"
                  type="text"
                  className="wb-input"
                  placeholder="Example: Blue or green, size Large"
                  value={itemNotes}
                  onChange={(e) => setItemNotes(e.target.value)}
                />
              </div>

              <button type="submit" disabled={busy} className="wb-btn-primary w-full sm:w-auto">
                <Plus className="w-5 h-5" />
                Add to My Wishlist
              </button>
            </form>
          </section>

          <section className="wb-card rounded-3xl p-6 sm:p-8 space-y-4">
            <h2 className="text-2xl font-extrabold text-slate-900">
              My Wishlist ({myItems.length})
            </h2>
            <p className="text-slate-600 text-base">
              Don&apos;t worry — we hide whether someone bought an item from your list so
              Christmas morning stays a surprise!
            </p>

            {myItems.length === 0 ? (
              <div className="bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl p-8 text-center text-slate-600 font-bold text-lg">
                Your list is empty right now. Add your first idea above!
              </div>
            ) : (
              <ul className="space-y-3">
                {myItems.map((item) => (
                  <li
                    key={item.id}
                    className="bg-white border-2 border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xl font-extrabold text-slate-900">
                          {item.title}
                        </span>
                        <PriorityBadge priority={item.priority} />
                      </div>
                      {item.price_note && (
                        <p className="text-slate-700 font-semibold">{item.price_note}</p>
                      )}
                      {item.notes && <p className="text-slate-600">{item.notes}</p>}
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-red-700 hover:text-red-900 font-bold underline underline-offset-2 pt-1"
                        >
                          <ExternalLink className="w-4 h-4" />
                          Open Website Link
                        </a>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteItem(item.id)}
                      disabled={busy}
                      className="wb-btn-secondary text-red-700 border-red-200 hover:bg-red-50 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* ==================== MY MATCH'S LIST TAB ==================== */}
      {tab === "family" && (
        <div className="space-y-5">
          <section className="wb-card rounded-3xl p-6 sm:p-8 space-y-5">
            {!exchange.is_drawn ? (
              <div className="text-center space-y-3 py-6">
                <p className="text-5xl" aria-hidden="true">
                  🎄
                </p>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Names haven&apos;t been drawn yet
                </h2>
                <p className="text-slate-700 text-lg max-w-lg mx-auto">
                  Once the host draws names, you&apos;ll see your Secret Santa
                  person&apos;s wishlist right here. Nobody else&apos;s list is shown!
                </p>
              </div>
            ) : !myReceiver ? (
              <div className="text-center space-y-3 py-6">
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Your match isn&apos;t ready yet
                </h2>
                <p className="text-slate-700 text-lg">
                  You joined after names were drawn. Ask the host to re-draw when
                  everyone is ready!
                </p>
              </div>
            ) : !revealMatch ? (
              <div className="text-center space-y-4 py-6">
                <p className="text-5xl" aria-hidden="true">
                  🎁
                </p>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Ready to see your person&apos;s wishlist?
                </h2>
                <p className="text-slate-700 text-lg max-w-md mx-auto">
                  Make sure nobody is peeking over your shoulder, then tap below to
                  reveal your match and their gift ideas.
                </p>
                <button
                  type="button"
                  onClick={() => setRevealMatch(true)}
                  className="wb-btn-primary text-xl px-8 py-4"
                >
                  <Eye className="w-6 h-6" />
                  Reveal My Match &amp; Wishlist
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                      <span aria-hidden="true">{myReceiver.avatar_emoji}</span>
                      <span>{myReceiver.display_name}&apos;s Wishlist</span>
                    </h2>
                    <p className="text-slate-600 text-base mt-0.5">
                      Only you can see this list. Tap{" "}
                      <strong>&ldquo;I Bought This&rdquo;</strong> to keep track!
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRevealMatch(false)}
                    className="wb-btn-secondary"
                  >
                    <EyeOff className="w-4 h-4" />
                    Hide
                  </button>
                </div>

                {matchItems.length === 0 ? (
                  <div className="bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl p-8 text-center text-slate-600 font-bold text-lg">
                    {myReceiver.display_name} hasn&apos;t added any gift ideas yet.
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {matchItems.map((item) => {
                      const claim = claims.find((c) => c.item_id === item.id);
                      const claimedByMe = claim?.claimed_by_user_id === currentUserId;
                      const claimedByOther = Boolean(claim && !claimedByMe);

                      return (
                        <li
                          key={item.id}
                          className={`rounded-2xl p-4 sm:p-5 border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                            claim
                              ? "bg-emerald-50/70 border-emerald-300"
                              : "bg-white border-slate-200"
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`text-xl font-extrabold ${
                                  claim
                                    ? "text-slate-700 line-through decoration-2"
                                    : "text-slate-900"
                                }`}
                              >
                                {item.title}
                              </span>
                              <PriorityBadge priority={item.priority} />
                            </div>
                            {item.price_note && (
                              <p className="text-slate-700 font-semibold">
                                {item.price_note}
                              </p>
                            )}
                            {item.notes && (
                              <p className="text-slate-600">{item.notes}</p>
                            )}
                            {item.url && (
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-red-700 hover:text-red-900 font-bold underline underline-offset-2 pt-1"
                              >
                                <ExternalLink className="w-4 h-4" />
                                Open Website Link
                              </a>
                            )}
                          </div>

                          <div className="shrink-0">
                            {claimedByOther ? (
                              <span className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-100 text-emerald-900 font-extrabold text-base border border-emerald-300">
                                <Check className="w-5 h-5" />
                                Already Bought
                              </span>
                            ) : claimedByMe ? (
                              <button
                                type="button"
                                onClick={() => handleToggleClaim(item)}
                                disabled={busy}
                                className="wb-btn-secondary border-emerald-500 text-emerald-900 bg-emerald-50 hover:bg-emerald-100"
                              >
                                <Check className="w-5 h-5 text-emerald-700" />
                                You Bought This (Undo)
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleToggleClaim(item)}
                                disabled={busy}
                                className="wb-btn-green"
                              >
                                <Heart className="w-5 h-5" />
                                I Bought This
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== HOST TOOLS TAB ==================== */}
      {tab === "host" && isHost && (
        <div className="space-y-5">
          {/* Draw Names Card */}
          <section className="wb-card rounded-3xl p-6 sm:p-8 space-y-4">
            <h2 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
              <Shuffle className="w-6 h-6 text-red-700" />
              Draw Secret Santa Names
            </h2>
            <p className="text-slate-700 text-base">
              We randomly match everyone while respecting your &ldquo;don&apos;t draw
              each other&rdquo; rules. Matches stay completely secret — not even you can
              peek at who got whom!
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleDrawNames}
                disabled={busy || members.length < 2}
                className="wb-btn-primary"
              >
                <Shuffle className="w-5 h-5" />
                {exchange.is_drawn ? "Re-Draw All Names" : "Draw Names Now"}
              </button>
              {exchange.is_drawn && (
                <button
                  type="button"
                  onClick={handleResetDraw}
                  disabled={busy}
                  className="wb-btn-secondary"
                >
                  <RotateCcw className="w-5 h-5" />
                  Reset Draw
                </button>
              )}
            </div>
            {members.length < 2 && (
              <p className="text-amber-800 font-bold text-sm">
                Add at least 2 people below before drawing names.
              </p>
            )}
          </section>

          {/* People & Invite Card */}
          <section className="wb-card rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Family Members ({members.length})
                </h2>
                <p className="text-slate-700 text-base">
                  Share the invite link, or add family members by name ahead of time.
                </p>
              </div>
              <button type="button" onClick={copyInviteLink} className="wb-btn-green">
                <Copy className="w-5 h-5" />
                {copiedInvite ? "Copied Link!" : "Copy Invite Link"}
              </button>
            </div>

            <ul className="divide-y divide-slate-200 border-2 border-slate-200 rounded-2xl bg-white overflow-hidden">
              {members.map((member) => (
                <li
                  key={member.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl" aria-hidden="true">
                      {member.avatar_emoji}
                    </span>
                    <div>
                      <p className="font-extrabold text-slate-900 text-lg flex items-center gap-2">
                        {member.display_name}
                        {member.role === "host" && (
                          <span className="text-xs bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
                            Host
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-slate-600 font-semibold">
                        {member.user_id
                          ? "Signed in and ready"
                          : "Invited (waiting for them to sign in)"}
                        {member.invite_email ? ` · ${member.invite_email}` : ""}
                      </p>
                    </div>
                  </div>
                  {member.user_id !== currentUserId && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(member)}
                      disabled={busy}
                      className="wb-btn-secondary text-red-700 border-red-200 hover:bg-red-50 py-2 px-3 min-h-[42px]"
                    >
                      <Trash2 className="w-4 h-4" />
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>

            <form
              onSubmit={handleAddMember}
              className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4"
            >
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-emerald-700" />
                  Pre-Add Someone by Name
                </h3>
                <p className="text-sm text-slate-600 font-semibold mt-0.5">
                  Enter an email <strong>or</strong> phone number so they can receive a
                  sign-in link.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  className="wb-input"
                  placeholder="Name (e.g., Grandma Rose)"
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  required
                />
                <select
                  className="wb-input"
                  aria-label="Pick an icon"
                  value={newMemberAvatar}
                  onChange={(e) => setNewMemberAvatar(e.target.value)}
                >
                  {FESTIVE_AVATARS.map((emoji) => (
                    <option key={emoji} value={emoji}>
                      Icon: {emoji}
                    </option>
                  ))}
                </select>
                <input
                  type="email"
                  className="wb-input"
                  placeholder="Email (or enter phone →)"
                  value={newMemberEmail}
                  onChange={(e) => setNewMemberEmail(e.target.value)}
                />
                <input
                  type="tel"
                  className="wb-input"
                  placeholder="Phone (e.g. +15551234567)"
                  value={newMemberPhone}
                  onChange={(e) => setNewMemberPhone(e.target.value)}
                />
              </div>
              <button type="submit" disabled={busy} className="wb-btn-green">
                <Plus className="w-5 h-5" />
                Add Family Member
              </button>
            </form>
          </section>

          {/* Exclusions Card */}
          <section className="wb-card rounded-3xl p-6 sm:p-8 space-y-4">
            <h2 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
              <Ban className="w-6 h-6 text-amber-700" />
              Who Shouldn&apos;t Draw Each Other?
            </h2>
            <p className="text-slate-700 text-base">
              Keep spouses or households from drawing each other. Rules work both ways.
            </p>

            {exclusions.length > 0 && (
              <ul className="space-y-2">
                {exclusions.map((ex) => (
                  <li
                    key={ex.id}
                    className="flex items-center justify-between gap-3 bg-amber-50 border-2 border-amber-200 rounded-2xl px-4 py-3"
                  >
                    <span className="font-bold text-slate-900">
                      {memberNameById(ex.member_a_id)} &harr;{" "}
                      {memberNameById(ex.member_b_id)} won&apos;t draw each other
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveExclusion(ex.id)}
                      className="text-red-700 font-bold text-sm hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={handleAddExclusion} className="grid sm:grid-cols-3 gap-3">
              <select
                className="wb-input"
                value={excludeA}
                onChange={(e) => setExcludeA(e.target.value)}
                aria-label="First person"
              >
                <option value="">First person...</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.display_name}
                  </option>
                ))}
              </select>
              <select
                className="wb-input"
                value={excludeB}
                onChange={(e) => setExcludeB(e.target.value)}
                aria-label="Second person"
              >
                <option value="">Second person...</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.display_name}
                  </option>
                ))}
              </select>
              <button type="submit" disabled={busy} className="wb-btn-secondary">
                <Plus className="w-5 h-5" />
                Add Rule
              </button>
            </form>
          </section>

          {/* Edit Event Details Card */}
          <section className="wb-card rounded-3xl p-6 sm:p-8 space-y-4">
            <h2 className="text-2xl font-extrabold text-slate-900">
              Edit Party Details
            </h2>
            <form onSubmit={handleSaveEventDetails} className="space-y-4">
              <div>
                <label htmlFor="edit-name" className="wb-label">
                  Exchange Name
                </label>
                <input
                  id="edit-name"
                  type="text"
                  className="wb-input"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="edit-date" className="wb-label">
                    Date
                  </label>
                  <input
                    id="edit-date"
                    type="date"
                    className="wb-input"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="edit-time" className="wb-label">
                    Time
                  </label>
                  <input
                    id="edit-time"
                    type="text"
                    className="wb-input"
                    placeholder="e.g., 4:00 PM"
                    value={editTime}
                    onChange={(e) => setEditTime(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="edit-location" className="wb-label">
                    Location
                  </label>
                  <input
                    id="edit-location"
                    type="text"
                    className="wb-input"
                    placeholder="e.g., Mom & Dad's house"
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="edit-budget" className="wb-label">
                    Spending Limit
                  </label>
                  <input
                    id="edit-budget"
                    type="text"
                    className="wb-input"
                    placeholder="e.g., $40"
                    value={editBudget}
                    onChange={(e) => setEditBudget(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="edit-notes" className="wb-label">
                  Note for Everyone
                </label>
                <textarea
                  id="edit-notes"
                  rows={3}
                  className="wb-input py-3"
                  placeholder="Parking tips, dinner plans, wrapping rules..."
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                />
              </div>
              <button type="submit" disabled={busy} className="wb-btn-primary">
                Save Party Details
              </button>
            </form>
          </section>

          {/* Delete Exchange Card */}
          <section className="wb-card rounded-3xl p-6 sm:p-8 border-red-300 bg-red-50/90 space-y-3">
            <h2 className="text-xl font-extrabold text-red-900">
              Delete This Exchange
            </h2>
            <p className="text-red-900/80 text-base">
              Permanently delete <strong>{exchange.name}</strong>, along with all
              members, wishlists, and secret matches.
            </p>
            <button
              type="button"
              onClick={handleDeleteExchange}
              disabled={busy}
              className="wb-btn-primary bg-red-800 hover:bg-red-900"
            >
              <Trash2 className="w-5 h-5" />
              Delete Exchange
            </button>
          </section>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ""}
        message={confirmState?.message ?? ""}
        confirmLabel={confirmState?.confirmLabel}
        tone={confirmState?.tone}
        busy={busy}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          confirmState?.action();
        }}
      />
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  badge?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-center gap-2 min-h-[50px] px-3 py-2.5 rounded-xl font-extrabold text-base transition cursor-pointer ${
        active
          ? "bg-white text-red-800 shadow"
          : "text-white hover:bg-white/15"
      }`}
    >
      {icon}
      <span>{label}</span>
      {typeof badge === "number" && badge > 0 && (
        <span
          className={`text-xs px-2 py-0.5 rounded-full font-extrabold ${
            active ? "bg-red-100 text-red-800" : "bg-white/25 text-white"
          }`}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

function DetailBox({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3 bg-white border-2 border-slate-200 rounded-2xl p-4">
      <div className="p-2.5 rounded-xl bg-slate-100 shrink-0">{icon}</div>
      <div>
        <p className="text-sm font-extrabold text-slate-500 uppercase tracking-wide">
          {label}
        </p>
        <p className="text-lg font-extrabold text-slate-900">{value}</p>
      </div>
    </div>
  );
}

function PriorityBadge({ priority }: { priority: "love" | "like" | "any" }) {
  if (priority === "love") {
    return (
      <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900">
        ⭐ Would love this!
      </span>
    );
  }
  if (priority === "like") {
    return (
      <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-sky-100 text-sky-900">
        Would like
      </span>
    );
  }
  return (
    <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
      Just an idea
    </span>
  );
}
