"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, CreditCard, FileText, LifeBuoy, Loader2, LogOut, MessageCircle, RefreshCw, ShieldCheck, Trash2, Users } from "lucide-react";
import DeleteRoutine from "@/components/app/DeleteRoutine";
import GetTheApp from "@/components/app/GetTheApp";
import { useReaderZone } from "@/components/app/LocalDate";
import Sheet from "@/components/app/Sheet";
import { openBayda } from "@/lib/bayda-open";
import { haptics } from "@/lib/haptics";
import { isIosShell, restoreNativePurchases } from "@/lib/native-iap";
import { createClient } from "@/lib/supabase/client";
import { USER_ROLES, type UserRole } from "@/lib/user-role";

export interface Membership {
  billedBy: "web" | "apple";
  until: string | null;
  ending: boolean;
}

export interface RoutineItem {
  id: string;
  name: string;
  detail: string;
  createdAt: string;
}

const longDay = (iso: string, timeZone: string | undefined) => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone });

/** The Profile tab: who you are, what you have, invites, help, and the way out. */
export default function SettingsClient({
  email,
  createdAt,
  role: savedRole,
  reports,
  sampleNext,
  studio,
  membership,
  routines: savedRoutines,
}: {
  email: string;
  createdAt: string;
  role: UserRole | null;
  /** Full reports left. Null = unlimited (admin). */
  reports: number | null;
  /** The one report on the account is the free sample. */
  sampleNext: boolean;
  studio: boolean;
  membership: Membership | null;
  routines: RoutineItem[];
}) {
  const zone = useReaderZone();
  const [app, setApp] = useState(false);
  const [role, setRole] = useState(savedRole);
  const [busy, setBusy] = useState<"billing" | "restore" | "out" | null>(null);
  const [note, setNote] = useState("");
  const [deleting, setDeleting] = useState<"closed" | "confirm" | "working" | "done">("closed");
  const [deleteError, setDeleteError] = useState("");
  const [routines, setRoutines] = useState(savedRoutines);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<RoutineItem | null>(null);
  const [routineNote, setRoutineNote] = useState("");

  useEffect(() => setApp(isIosShell()), []);

  const pickRole = async (next: UserRole) => {
    if (next === role) return;
    const before = role;
    haptics.tap();
    setRole(next);
    const { error } = await createClient().auth.updateUser({ data: { role: next } });
    if (error) setRole(before);
  };

  const manageBilling = async () => {
    setBusy("billing");
    setNote("");
    try {
      const res = await fetch("/api/billing-portal", { method: "POST" });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.url) {
        window.location.href = data.url;
        return;
      }
      setNote("We couldn't open billing just now. Try again, or email danceroutinex@gmail.com.");
    } catch {
      setNote("No connection. Try again in a moment.");
    }
    setBusy(null);
  };

  const restore = async () => {
    setBusy("restore");
    setNote("");
    const result = await restoreNativePurchases();
    setNote(result.ok ? result.message : result.error);
    setBusy(null);
  };

  const signOut = async () => {
    setBusy("out");
    await createClient().auth.signOut().catch(() => {});
    // A full page load, so nothing from this account is left on the screen.
    window.location.href = app ? "/" : "/login";
  };

  const deleteAccount = async () => {
    setDeleting("working");
    setDeleteError("");
    try {
      const res = await fetch("/api/account", { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "We couldn't delete the account. Try again.");
      }
      setDeleting("done");
      await createClient().auth.signOut().catch(() => {});
      setTimeout(() => (window.location.href = "/"), 1800);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setDeleting("confirm");
    }
  };

  const planLine = membership
    ? membership.ending
      ? `Ends ${membership.until ? longDay(membership.until, zone) : "after this month"}`
      : membership.until
        ? `Renews ${longDay(membership.until, zone)}`
        : "Active"
    : null;

  return (
    <div className="rx-screen">
      <h1 className="rx-h1">Profile</h1>
      <p className="rx-sub mt-1.5 break-all">{email}</p>

      <section className="rx-card rx-card-lit rx-pad mt-5">
        <div className="flex items-center justify-between gap-4">
          {sampleNext ? (
            <>
              <p className="min-w-0">
                <span className="block font-[family-name:var(--font-display)] text-[1.5rem] font-semibold leading-tight">Your first routine is free</span>
                <span className="mt-1 block text-[0.9rem] leading-snug text-[#C9C6D2]">The score, the judge sheet and the first circled moment.</span>
              </p>
              <Link href="/upload" className="rx-btn rx-btn-main rx-btn-sm shrink-0">Score it</Link>
            </>
          ) : (
            <>
              <div className="min-w-0">
                <p className="text-[0.88rem] text-[#C9C6D2]">{studio ? "Reports left in the studio pool" : "Full reports left"}</p>
                <p className="mt-0.5 font-[family-name:var(--font-display)] text-[3.2rem] font-semibold leading-none tabular-nums">{reports ?? "Unlimited"}</p>
              </div>
              {!studio && reports !== null && <Link href="/dashboard#get-reports" className="rx-btn rx-btn-quiet rx-btn-sm shrink-0">Get more</Link>}
            </>
          )}
        </div>
        {membership && (
          <div className="mt-4 flex items-center justify-between gap-4 border-t border-white/10 pt-4">
            <p className="min-w-0">
              <span className="block font-semibold">Season Member</span>
              <span className="block text-[0.86rem] text-[#C9C6D2]">{planLine}</span>
            </p>
            {membership.billedBy === "web" ? (
              <button type="button" onClick={manageBilling} disabled={busy === "billing"} className="rx-btn rx-btn-quiet rx-btn-sm shrink-0">
                {busy === "billing" ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Opening" /> : "Manage"}
              </button>
            ) : (
              <a href={app ? "itms-apps://apps.apple.com/account/subscriptions" : "https://apps.apple.com/account/subscriptions"} className="rx-btn rx-btn-quiet rx-btn-sm shrink-0">Manage</a>
            )}
          </div>
        )}
      </section>

      <section className="mt-6">
        <p className="rx-label mb-2">You are a</p>
        <div className="rx-seg" role="radiogroup" aria-label="Who uses this account">
          {(Object.keys(USER_ROLES) as UserRole[]).map((r) => (
            <button key={r} type="button" role="radio" aria-checked={role === r} onClick={() => pickRole(r)}>{USER_ROLES[r].label}</button>
          ))}
        </div>
      </section>

      <div className="rx-list mt-6">
        <Row href="/referrals" icon={Users} title="Invite a teammate" detail="You each get a report when they buy their first one" />
        {!membership && !studio && <Row href="/dashboard#get-reports" icon={CreditCard} title="Season Member" detail="4 full reports a month, practice plans and the Season Tracker" />}
        {app && <Row onClick={restore} icon={RefreshCw} spin={busy === "restore"} title={busy === "restore" ? "Checking with the App Store" : "Restore purchases"} detail="If something you bought in the app is missing" />}
      </div>
      {note && <p role="status" className="mt-3 px-1 text-[0.92rem] leading-relaxed text-[#E3E1E9]">{note}</p>}

      <div className="mt-6"><GetTheApp from="profile" /></div>

      <div className="rx-list mt-6">
        <Row onClick={() => openBayda()} icon={MessageCircle} title="Ask Bayda" detail="Scoring, your reports, competition day" />
        <Row href="/support" icon={LifeBuoy} title="Help and support" />
        <Row href="/privacy" icon={ShieldCheck} title="Privacy" />
        <Row href="/terms" icon={FileText} title="Terms" />
      </div>

      <div className="rx-list mt-6">
        <Row onClick={signOut} icon={LogOut} spin={busy === "out"} title="Log out" />
        {(routines.length > 0 || picking) && (
          <Row
            onClick={() => {
              setPicked(null);
              setRoutineNote("");
              setPicking(true);
            }}
            icon={Trash2}
            title="Delete a routine"
            detail="Remove one report and its frames. Your account stays."
          />
        )}
        <Row onClick={() => setDeleting("confirm")} icon={Trash2} title="Delete account" danger />
      </div>

      <p className="rx-note mt-6 text-center">Member since {new Date(createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: zone })}</p>

      <Sheet open={picking} onClose={() => setPicking(false)} title={picked ? "Delete this routine?" : "Delete a routine"}>
        {picked ? (
          <DeleteRoutine
            key={picked.id}
            videoId={picked.id}
            name={picked.name}
            onKeep={() => setPicked(null)}
            onDeleted={() => {
              setRoutines((all) => all.filter((r) => r.id !== picked.id));
              setRoutineNote(`${picked.name} is deleted.`);
              setPicked(null);
            }}
          />
        ) : (
          <>
            {routineNote && <p role="status" className="mb-3 text-[0.95rem] text-[#E3E1E9]">{routineNote}</p>}
            <p className="rx-sub">{routines.length ? "Pick the one to remove. You confirm on the next step." : "There are no routines on your account."}</p>
            {routines.length > 0 && (
              <div className="rx-list mt-4 max-h-[50vh] !overflow-y-auto">
                {routines.map((r) => (
                  <Row key={r.id} onClick={() => setPicked(r)} icon={Trash2} title={r.name} detail={[r.detail, longDay(r.createdAt, zone)].filter(Boolean).join(" · ")} />
                ))}
              </div>
            )}
          </>
        )}
      </Sheet>

      <Sheet open={deleting !== "closed"} onClose={() => deleting === "confirm" && setDeleting("closed")} title={deleting === "done" ? "Account deleted" : "Delete this account?"}>
        {deleting === "done" ? (
          <p className="rx-sub">Everything has been removed. Taking you back to the start.</p>
        ) : (
          <>
            <p className="rx-sub">This removes your login, every report and score, the season history, your purchases and any reports you have left. It cannot be undone.</p>
            {membership?.billedBy === "web" && <p className="mt-3 text-[0.95rem] leading-relaxed text-[#E3E1E9]">Your Season Member plan is cancelled right away. No further charges.</p>}
            {membership?.billedBy === "apple" && (
              <p className="mt-3 rounded-2xl bg-[#FBBF24]/10 px-4 py-3 text-[0.95rem] leading-relaxed text-amber-100">
                Cancel your Season Member plan first: Settings, your name, Subscriptions. Apple bills it, and deleting this account does not stop it.
              </p>
            )}
            {!membership && <p className="mt-3 text-[0.92rem] leading-relaxed text-[#A9A7B2]">If you subscribed in the iPhone app, cancel that in your Apple ID settings too.</p>}
            {deleteError && <p role="alert" className="mt-3 text-[0.92rem] text-rose-200">{deleteError}</p>}
            <button type="button" onClick={deleteAccount} disabled={deleting === "working"} className="rx-btn rx-block mt-5 !border-0 !bg-rose-600 !text-white">
              {deleting === "working" ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Deleting" /> : "Delete everything"}
            </button>
            <button type="button" onClick={() => setDeleting("closed")} disabled={deleting === "working"} className="rx-btn rx-btn-quiet rx-block mt-2.5">Keep my account</button>
          </>
        )}
      </Sheet>
    </div>
  );
}

function Row({
  href,
  onClick,
  icon: Icon,
  title,
  detail,
  danger,
  spin,
}: {
  href?: string;
  onClick?: () => void;
  icon: typeof Users;
  title: string;
  detail?: string;
  danger?: boolean;
  spin?: boolean;
}) {
  const inner = (
    <>
      <Icon className={`h-5 w-5 shrink-0 ${danger ? "text-rose-300" : "text-[#C9C6D2]"} ${spin ? "animate-spin" : ""}`} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className={`block font-medium ${danger ? "text-rose-200" : ""}`}>{title}</span>
        {detail && <span className="block text-[0.84rem] leading-snug text-[#A9A7B2]">{detail}</span>}
      </span>
      {!danger && <ChevronRight className="h-5 w-5 shrink-0 text-[#85838F]" aria-hidden />}
    </>
  );
  return href ? <Link href={href} className="rx-row">{inner}</Link> : <button type="button" onClick={onClick} className="rx-row">{inner}</button>;
}
