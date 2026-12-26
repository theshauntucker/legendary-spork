"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowRight, ChevronDown, Loader2, RotateCcw, ShieldCheck } from "lucide-react";
import OfferPicker from "@/components/app/OfferPicker";
import DancerAutocomplete from "@/components/DancerAutocomplete";
import ConsentCheck from "@/components/upload/ConsentCheck";
import VideoPicker from "@/components/upload/VideoPicker";
import { CONSENT_VERSION } from "@/lib/consent";
import { haptics } from "@/lib/haptics";
import { createClient } from "@/lib/supabase/client";
import { track } from "@/lib/track";
import { entryOptions, routineKind } from "@/lib/routine-kind";
import type { UserRole } from "@/lib/user-role";
import {
  extractFrames, framesToBase64, loadVideoMetadata,
  type ExtractionProgress,
} from "@/lib/video-processor";

const AGE_GROUPS = ["Mini (5-6)", "Petite (6-9)", "Junior (9-12)", "Teen (12-15)", "Senior (15-19)", "Adult (20+)"];
const STYLES = [
  "Jazz", "Contemporary", "Lyrical", "Hip Hop", "Tap", "Ballet", "Musical Theater",
  "Pom", "Acro", "Cheer", "Open / Freestyle", "Clogging", "Pointe", "Character", "Improvisation",
];
const COMPETITIONS = [
  "StarQuest", "Showstopper", "JUMP", "NUVO", "The Dance Awards", "World of Dance", "Xtreme", "Thunderstruck",
  "Starpower", "NDA", "Hollywood Vibe", "Tremaine", "Velocity", "Revel", "iHollywood",
];

/** The division somebody picked last time, so the second video is two taps. */
const LAST_KEY = "rx_last_routine_v1";

type Stage = "idle" | "extracting" | "uploading" | "done" | "error";

interface CreditInfo {
  hasCredits: boolean;
  remaining: number;
  isAdmin: boolean;
  sampleNext?: boolean;
  role?: UserRole | null;
  source?: "personal" | "studio";
  lockedReport?: { videoId: string; score: number; name: string } | null;
}

/**
 * Choose the video, three taps about the division, go (rebuilt Dec 24 2026).
 *
 * The old screen asked for the video, eleven fields and a consent line most
 * people here could not truthfully agree to, and said "Upload" to families
 * worried about uploading. Now only what the judges need is on screen; the
 * season details are one tap away, and the last division is remembered.
 */
function UploadInner() {
  const router = useRouter();
  const params = useSearchParams();

  const [file, setFile] = useState<File | null>(null);
  const [style, setStyle] = useState("");
  const [ageGroup, setAgeGroup] = useState("");
  const [entry, setEntry] = useState("");
  // Cheer has its own four entries, so a remembered "Production" is asked again.
  const entries = entryOptions(style);
  const entryType = entries.some((o) => o.value === entry) ? entry : "";
  const [dancerName, setDancerName] = useState("");
  // Set when a studio member picks from their roster; /api/analyze links the
  // video to that dancer. Free text leaves it null.
  const [studioDancerId, setStudioDancerId] = useState<string | null>(null);
  const [routineName, setRoutineName] = useState("");
  const [studioName, setStudioName] = useState("");
  const [choreographer, setChoreographer] = useState("");
  const [competitionName, setCompetitionName] = useState("");
  const [competitionDate, setCompetitionDate] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [parentVideoId, setParentVideoId] = useState<string | null>(null);

  const [who, setWho] = useState<UserRole | null>(null);
  const [consent, setConsent] = useState(false);

  const [credit, setCredit] = useState<CreditInfo | null>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [still, setStill] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<{ videoId?: string; name: string } | null>(null);
  const [force, setForce] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const busy = stage === "extracting" || stage === "uploading" || stage === "done";
  const rescoring = !!parentVideoId;

  // Arriving from "Score the improved version": everything but the video is known.
  useEffect(() => {
    const get = (k: string) => params.get(k) || "";
    if (get("parentVideoId")) setParentVideoId(get("parentVideoId"));
    let last: Record<string, string> = {};
    try {
      last = JSON.parse(localStorage.getItem(LAST_KEY) || "{}") as Record<string, string>;
    } catch {
      /* private mode or first visit */
    }
    setStyle(get("style") || last.style || "");
    setEntry(get("entryType") || last.entryType || "");
    setAgeGroup(get("ageGroup") || last.ageGroup || "");
    setDancerName(get("dancerName") || last.dancerName || "");
    setStudioName(get("studioName") || last.studioName || "");
    setRoutineName(get("routineName"));
    setChoreographer(get("choreographer"));
    if (get("studioDancerId")) setStudioDancerId(get("studioDancerId"));
  }, [params]);

  const loadCredit = useCallback(async () => {
    try {
      const r = await fetch("/api/credits", { credentials: "include" });
      if (!r.ok) return;
      const d = (await r.json()) as CreditInfo;
      if (typeof d.hasCredits === "boolean") {
        setCredit(d);
        if (d.role) setWho((w) => w ?? d.role ?? null);
      }
    } catch {
      /* the server checks again when the routine is sent */
    }
  }, []);
  useEffect(() => void loadCredit(), [loadCredit]);

  // "It's a different video" re-sends the same form without the check.
  useEffect(() => {
    if (force && stage === "idle") formRef.current?.requestSubmit();
  }, [force, stage]);

  const fail = (message: string, to: Stage = "idle") => {
    setStage(to);
    setError(message);
    haptics.error();
    requestAnimationFrame(() => errorRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    if (!file) return fail("Choose the video first.");
    const missing = [!style && "style", !ageGroup && "age division", !entryType && "entry"].filter(Boolean);
    if (missing.length) return fail(`Pick the ${missing.join(" and the ")} so it's scored in the right division.`);
    if (!who) return fail("Tell us who's in the video.");
    if (!consent) return fail("Tick the box to confirm you have the OK for this video.");

    haptics.select();
    setProgress(4);

    try {
      setStage("extracting");
      setStatus("Opening your video");
      const meta = await loadVideoMetadata(file);
      const frameCount = Math.min(Math.max(12, Math.ceil(meta.duration / 5)), 20);
      const frames = await extractFrames(file, frameCount, (p: ExtractionProgress) => {
        setProgress(Math.max(4, Math.round((p.current / p.total) * 60)));
        if (p.stage === "extracting") setStatus(`Picking frame ${p.current} of ${p.total} on your device`);
      });

      setStage("uploading");
      setProgress(68);
      setStatus("Sending the still frames to the judges");
      const base64 = await framesToBase64(frames);
      const phashes = frames.slice(0, 3).map((f) => f.phash).filter((h): h is string => typeof h === "string" && h.length === 16);
      const autoNamed = !routineName.trim();
      const payload = JSON.stringify({
        frames: base64,
        phashes,
        ...(parentVideoId ? { parentVideoId } : {}),
        ...(force ? { forceUpload: true } : {}),
        metadata: {
          // A routine with no name yet is called what it is: "Jazz solo".
          routineName: routineName.trim() || routineKind(style, entryType),
          autoNamed: autoNamed || undefined,
          dancerName: dancerName.trim() || undefined,
          studioDancerId: studioDancerId || undefined,
          studioName: studioName.trim() || undefined,
          choreographer: choreographer.trim() || undefined,
          competitionName: competitionName.trim() || undefined,
          competitionDate: competitionDate || undefined,
          ageGroup, style, entryType,
          duration: meta.duration,
          resolution: `${meta.width}x${meta.height}`,
          originalFilename: file.name,
          originalFileSize: file.size,
          consent: { by: who, version: CONSENT_VERSION },
        },
      });

      let res: Response | null = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        const abort = new AbortController();
        const timer = setTimeout(() => abort.abort(), 180_000);
        try {
          res = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, signal: abort.signal });
          break;
        } catch (err) {
          if (attempt === 2) throw err;
          setStatus("The connection dropped. Trying again");
          await new Promise((r) => setTimeout(r, (attempt + 1) * 2000));
        } finally {
          clearTimeout(timer);
        }
      }
      if (!res) throw new Error("We couldn't reach the judges. Check your connection and try again.");

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (res.status === 409 && data.code === "DUPLICATE_VIDEO") {
          setStage("idle");
          setProgress(0);
          setDuplicate({ videoId: data.existingVideoId, name: data.existingRoutineName });
          return;
        }
        if (res.status === 402) {
          setStage("idle");
          setProgress(0);
          setCredit((c) => ({ ...(c ?? { isAdmin: false }), hasCredits: false, remaining: 0 }) as CreditInfo);
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
        if (res.status === 401) {
          router.push("/login?redirect=/upload");
          return;
        }
        throw new Error("Something went wrong on our side. Nothing was used from your account. Please try again.");
      }

      const { videoId } = (await res.json()) as { videoId: string };
      setProgress(100);
      setStage("done");
      setStatus("Sent. Opening the judges' table");
      haptics.success();
      track("routine_submitted", { style, entry: entryType, sample: !!credit?.sampleNext, by: who });
      try {
        localStorage.setItem(LAST_KEY, JSON.stringify({ style, entryType, ageGroup, dancerName: dancerName.trim(), studioName: studioName.trim() }));
        // One frame, kept on this device only, so the wait shows their routine.
        const keep = still || frames[Math.floor(frames.length * 0.4)]?.dataUrl;
        if (keep) sessionStorage.setItem(`rx_still_${videoId}`, keep);
      } catch {
        /* private mode */
      }
      // Remember who they are for accounts made before we asked.
      if (!credit?.role) void createClient().auth.updateUser({ data: { role: who } }).catch(() => {});
      window.location.href = `/processing/${videoId}`;
    } catch (err) {
      const raw = err instanceof Error ? err.message : "";
      fail(/fetch|network|abort/i.test(raw) ? "The connection dropped. Check it and try again. Nothing was used from your account." : raw || "Something went wrong. Please try again.", "error");
    }
  };

  // ── Out of reports: the offer first, not a form that ends in a wall ───────
  if (credit && !credit.hasCredits && !credit.isAdmin) {
    const studio = credit.source === "studio";
    const locked = credit.lockedReport;
    return (
      <div className="rx-screen">
        <h1 className="rx-h1">{studio ? "The studio is out of reports" : "Score another routine"}</h1>
        <p className="rx-sub mt-2.5">
          {studio ? "Ask the studio owner to add more, then come back and pick the video." : "Pick what fits the season, then choose the video."}
        </p>
        {locked && !studio && (
          <Link href={`/analysis/${locked.videoId}#unlock`} className="rx-card rx-card-lit rx-pad mt-6 flex items-center gap-4">
            <span className="font-[family-name:var(--font-display)] text-4xl font-semibold tabular-nums text-white">{locked.score}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-white">The full report for {locked.name} is waiting</span>
              <span className="block text-sm text-[#C9C6D2]">Open the fixes behind that score first</span>
            </span>
            <ArrowRight className="h-5 w-5 shrink-0 text-white" aria-hidden />
          </Link>
        )}
        {!studio && (
          <div className="mt-6">
            <OfferPicker mode="buy" onDone={() => void loadCredit()} />
          </div>
        )}
        <Link href="/dashboard" className="rx-btn rx-btn-quiet rx-block mt-4">Back to my reports</Link>
      </div>
    );
  }

  const free = !!credit?.sampleNext;

  // ── Working ──────────────────────────────────────────────────────────────
  if (busy) {
    return (
      <div className="rx-screen" role="status" aria-live="polite">
        <h1 className="rx-h1">{stage === "done" ? "On its way" : "Getting it ready"}</h1>
        <p className="rx-sub mt-2.5">Your video stays on your device. Only still frames are sent.</p>
        <div className="rx-card rx-card-lit mt-6">
          <div className="rx-scan">
            {still ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={still} alt="A still from your video" />
            ) : (
              <div className="flex h-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-white/70" aria-hidden /></div>
            )}
          </div>
          <div className="rx-pad">
            <div className="flex items-baseline justify-between gap-3 text-[0.95rem]">
              <span className="min-w-0 truncate text-white">{status}</span>
              <span className="tabular-nums text-[#A9A7B2]">{progress}%</span>
            </div>
            <div className="rx-bar mt-3"><span style={{ width: `${progress}%` }} /></div>
          </div>
        </div>
        <p className="rx-note mt-4 text-center">Keep this screen open for a few seconds.</p>
      </div>
    );
  }

  // ── Choose and send ──────────────────────────────────────────────────────
  return (
    <div className="rx-screen" data-rx-stage={free ? "free-ready" : undefined}>
      <h1 className="rx-h1">{rescoring ? "Score the new version" : "Pick the video"}</h1>
      <p className="rx-sub mt-2.5">
        {rescoring
          ? `The judges compare it with the last run of “${routineName || "this routine"}” and tell you what changed.`
          : free
            ? "Your first routine is free. You get the score, the judge sheet and one full note."
            : "Score, judge sheet and the moments to fix, usually in 1 to 3 minutes."}
      </p>

      <form ref={formRef} onSubmit={submit} noValidate className="mt-5 space-y-5">
        <VideoPicker
          file={file}
          onPick={(f) => {
            setFile(f);
            setStill(null);
            setError("");
            setStage("idle");
            setDuplicate(null);
            setForce(false);
            track("video_chosen", { big: f.size > 500 * 1024 * 1024 });
          }}
          onStill={setStill}
          onProblem={(m) => {
            setFile(null);
            fail(m);
          }}
        />

        <div className="grid grid-cols-2 gap-3">
          <Pick id="style" label="Style" value={style} onChange={setStyle} options={STYLES} wide />
          <Pick id="age" label="Age division" value={ageGroup} onChange={setAgeGroup} options={AGE_GROUPS} />
          <Pick id="entry" label="Entry" value={entryType} onChange={setEntry} options={entries} />
        </div>

        <div>
          <label className="rx-label mb-1.5 block" htmlFor="dancer">
            {who === "dancer" ? "Your first name" : who === "coach" ? "Dancer or team name" : "Dancer or team name"} <span className="font-normal text-[#85838F]">(optional)</span>
          </label>
          <DancerAutocomplete
            value={{ displayName: dancerName, studioDancerId }}
            onChange={(v) => {
              setDancerName(v.displayName);
              setStudioDancerId(v.studioDancerId);
            }}
          />
        </div>

        <div className="rx-list">
          <button type="button" className="rx-row" aria-expanded={detailsOpen} onClick={() => setDetailsOpen((o) => !o)}>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">Routine and competition details</span>
              <span className="rx-note block truncate">
                {[routineName, competitionName, studioName].filter(Boolean).join(" · ") || "Optional. They keep the season organized"}
              </span>
            </span>
            <ChevronDown className={`h-5 w-5 shrink-0 text-[#8E8C98] transition-transform ${detailsOpen ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {detailsOpen && (
            <div className="space-y-4 border-t border-white/[0.06] p-4">
              <Field id="routine" label="Routine name" value={routineName} onChange={setRoutineName} placeholder="Into the Light" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field id="competition" label="Competition" value={competitionName} onChange={setCompetitionName} placeholder="StarQuest" list="rx-comps" />
                <div>
                  <label htmlFor="comp-date" className="rx-label mb-1.5 block">Competition date</label>
                  <input id="comp-date" type="date" value={competitionDate} onChange={(e) => setCompetitionDate(e.target.value)} className="rx-field [color-scheme:dark]" />
                </div>
              </div>
              <Field id="studio" label="Studio or gym" value={studioName} onChange={setStudioName} placeholder="Elite Dance Academy" />
              <Field id="choreo" label="Choreographer" value={choreographer} onChange={setChoreographer} placeholder="Ms. Sarah" />
              <datalist id="rx-comps">{COMPETITIONS.map((c) => <option key={c} value={c} />)}</datalist>
            </div>
          )}
        </div>

        <ConsentCheck
          who={who}
          onWho={(r) => {
            setWho(r);
            setConsent(false);
          }}
          checked={consent}
          onChecked={setConsent}
        />

        {duplicate && (
          <div className="rx-card rx-pad" role="alert">
            <p className="font-semibold text-white">This looks like “{duplicate.name}”</p>
            <p className="rx-sub mt-1 !text-[0.92rem]">
              It&apos;s already been scored. To see progress, film a new run and send that one.
            </p>
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {duplicate.videoId && <Link href={`/analysis/${duplicate.videoId}`} className="rx-btn rx-btn-quiet rx-btn-sm">Open that report</Link>}
              <button
                type="button"
                className="rx-btn rx-btn-quiet rx-btn-sm"
                onClick={() => {
                  setDuplicate(null);
                  setForce(true);
                }}
              >
                It&apos;s a different video
              </button>
            </div>
          </div>
        )}

        {error && (
          <div ref={errorRef} role="alert" className="flex items-start gap-3 rounded-2xl border border-rose-400/25 bg-rose-500/10 p-4">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" aria-hidden />
            <div className="min-w-0 flex-1 text-[0.95rem] leading-relaxed text-rose-100">
              {error}
              {stage === "error" && (
                <button type="submit" className="mt-2 flex items-center gap-1.5 font-semibold text-white">
                  <RotateCcw className="h-4 w-4" aria-hidden /> Try again
                </button>
              )}
            </div>
          </div>
        )}

        <div>
          <button type="submit" className="rx-btn rx-btn-main rx-block" data-dim={!file || !consent || undefined}>
            {rescoring ? "Score this version" : "Score my routine"} <ArrowRight className="h-5 w-5" aria-hidden />
          </button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-sm text-[#C9C6D2]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden />
            <span className="text-balance">
              {free
                ? "Free, no card. Your video stays on your device."
                : credit && !credit.isAdmin && credit.source !== "studio"
                  ? `Uses ${credit.remaining === 1 ? "your last report" : `1 of your ${credit.remaining} reports`}. Your video stays on your device.`
                  : "Your video never leaves your device."}
            </span>
          </p>
        </div>
      </form>
    </div>
  );
}

function Pick({ id, label, value, onChange, options, wide }: { id: string; label: string; value: string; onChange: (v: string) => void; options: Array<string | { value: string; label: string }>; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2" : ""}>
      <label htmlFor={id} className="rx-label mb-1.5 block">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="rx-field" data-empty={!value || undefined}>
        <option value="" disabled>Choose</option>
        {options.map((o) => (typeof o === "string" ? { value: o, label: o } : o)).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

function Field({ id, label, value, onChange, placeholder, list }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder: string; list?: string }) {
  return (
    <div>
      <label htmlFor={id} className="rx-label mb-1.5 block">{label}</label>
      <input id={id} type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} list={list} autoComplete="off" className="rx-field" />
    </div>
  );
}

export default function UploadPage() {
  return (
    <Suspense>
      <UploadInner />
    </Suspense>
  );
}
