"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronRight, ClipboardList, Loader2, Lock, RefreshCw, TrendingUp } from "lucide-react";
import AppStoreReviewLink from "@/components/AppStoreReviewLink";
import MilestoneCelebration from "@/components/MilestoneCelebration";
import RateReportPrompt from "@/components/RateReportPrompt";
import SampleUnlock, { SampleUnlockBar, goToUnlock } from "@/components/SampleUnlock";
import DeleteRoutine from "@/components/app/DeleteRoutine";
import JudgeRows from "@/components/app/JudgeRows";
import ScoreScale from "@/components/app/ScoreScale";
import Sheet from "@/components/app/Sheet";
import Fixes from "@/components/report/Fixes";
import Moments, { Blurred, OpenMoment, matchFrames } from "@/components/report/Moments";
import ReportActions from "@/components/report/ReportActions";
import SeasonProgress from "@/components/report/SeasonProgress";
import type { AnalysisData } from "@/components/report/types";
import SpotlightUpsell from "@/components/spotlight/SpotlightUpsell";
import { SCORE_BANDS } from "@/data/score-bands";
import { awardFor, distanceLine } from "@/lib/award";
import { isCheer, routineKind } from "@/lib/routine-kind";
import { elsewhere } from "@/lib/score-across";

/**
 * The report (rebuilt Dec 24 2026).
 *
 * Full:   score → what moved → judge sheet → fixes → moments → panel → next.
 * Sample: score → judge sheet → one note, open, with its frame → the offer →
 *         everything else, blurred. The open note sits right before the ask,
 *         because it is the proof of what the rest is like.
 */
export default function AnalysisReport({ analysis: a }: { analysis: AnalysisData }) {
  const award = awardFor(a.totalScore);
  const locked = !!a.locked;
  const named = !!a.dancerName && a.dancerName !== "Dancer";
  const kind = routineKind(a.style, a.entryType);
  const titled = a.routineName.trim().toLowerCase() !== kind.toLowerCase();
  const facts = [titled ? kind : "", a.ageGroup, a.duration].filter((s) => s && s !== "—").join(" · ");

  const frames = matchFrames(a.timelineNotes, a.frames);
  const openIdx = a.timelineNotes.findIndex((n) => !n.locked && n.type === "positive");
  const free = locked ? a.timelineNotes.findIndex((n) => !n.locked) : -1;
  const heroIdx = [openIdx, free, 0].find((i) => i >= 0 && frames[i]) ?? frames.findIndex(Boolean);
  const hero = heroIdx >= 0 ? frames[heroIdx] : undefined;
  // One dancer in a wide shot is small on a phone, so close in on the circle.
  // Groups are shown whole: the picture is the formation.
  const zoom = /solo/i.test(a.entryType) ? 1.45 : /duo|duet|trio/i.test(a.entryType) ? 1.2 : 1;
  const rest = locked ? a.timelineNotes.filter((_, i) => i !== free) : a.timelineNotes;

  const line = `${kind || "Routine"}: ${a.totalScore} out of 300, ${award}`;
  const parentMessage =
    a.role === "dancer"
      ? `Can you open my RoutineX report? My ${kind.toLowerCase() || "routine"} scored ${a.totalScore} out of 300 and this shows what to fix. It's ${a.firstPrice ? "$0.99" : "$1.99"}, no account needed.`
      : `Can you open this RoutineX report? The ${kind.toLowerCase() || "routine"} scored ${a.totalScore} out of 300 and this shows what to fix. It's ${a.firstPrice ? "$0.99" : "$1.99"}, no account needed.`;
  const again = `/upload?${new URLSearchParams({
    parentVideoId: a.id,
    routineName: a.routineName,
    style: a.style,
    entryType: a.entryType,
    ageGroup: a.ageGroup,
    ...(named ? { dancerName: a.dancerName } : {}),
  })}`;

  const Title = a.demo ? "h2" : "h1";

  if (!a.totalScore) {
    return (
      <div className="rx-screen">
        <h1 className="rx-h1">This report isn&apos;t here</h1>
        <p className="rx-sub mt-2.5">It may belong to another account, or it was deleted.</p>
        <Link href="/dashboard" className="rx-btn rx-btn-main rx-block mt-6">My reports</Link>
      </div>
    );
  }

  return (
    <div className="rx-screen !pt-0" data-rx-stage={locked ? "sample-locked" : "report-open"}>
      {a.showReviewPrompt && <RateReportPrompt analysisId={a.id} />}
      {!!a.milestones?.length && <MilestoneCelebration milestones={a.milestones} videoId={a.id} line={line} scoreUrl={a.links?.score ?? null} />}

      <header className="rx-hero" data-photo={hero ? "" : undefined}>
        {hero && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={hero.url} alt="" className="rx-hero-photo" />
        )}
        <div className="rx-hero-copy">
          {locked && <span className="rx-tag mb-3 inline-block">Free sample</span>}
          {a.demo && <h1 className="rx-tag mb-3 inline-block">Sample {a.demo} score report</h1>}
          {a.demo && <span className="rx-demo-tag mb-3 ml-2 inline-block">AI-generated {a.demo === "cheer" ? "athlete" : "dancer"}</span>}
          <Title className="font-[family-name:var(--font-display)] text-[1.7rem] font-semibold leading-tight">{a.routineName}</Title>
          <p className="mt-1 text-[0.92rem] text-[#C9C6D2]">{[named ? a.dancerName : "", facts].filter(Boolean).join(" · ")}</p>
          <div className="mt-4 flex items-end justify-between gap-4">
            <p className="font-[family-name:var(--font-display)] text-[5.6rem] font-semibold leading-[0.92] tracking-[-0.04em] tabular-nums">
              {a.totalScore}
              <span className="ml-2 font-[family-name:var(--font-sans)] text-base font-medium tracking-normal text-[#A9A7B2]">/ 300</span>
            </p>
            <p className="pb-1 text-right">
              <span className="block font-[family-name:var(--font-display)] text-[1.45rem] font-semibold leading-tight text-[#FCD34D]">{award}</span>
              <span className="mt-0.5 block text-[0.84rem] leading-snug text-[#C9C6D2]">{distanceLine(a.totalScore)}</span>
            </p>
          </div>
        </div>
      </header>

      <div className="mt-5"><ScoreScale score={a.totalScore} /></div>

      {a.demo ? (
        <>
          <nav className="rx-seg mt-5" aria-label="Sample reports">
            <Link href="/sample-analysis" aria-current={a.demo === "dance" ? "page" : undefined}>Dance</Link>
            <Link href="/sample-analysis/cheer" aria-current={a.demo === "cheer" ? "page" : undefined}>Cheer</Link>
          </nav>
          <p className="rx-sub mt-4">
            {a.demo === "cheer"
              ? "This is a full report, start to finish. The athlete is AI-generated and the score is an example, so no real athlete is on show. One frame is pictured here. Yours shows your own frames next to the notes."
              : "This is a full report, start to finish. The dancer is AI-generated and the score is an example, so no real dancer is on show. Yours reads the same way, on your own frames."}
          </p>
        </>
      ) : (
      <div className="mt-5">
        <ReportActions
          videoId={a.id}
          line={line}
          scoreUrl={a.links?.score ?? null}
          cardUrl={a.links?.card ?? null}
          pdf={!locked}
          fileName={`${(a.routineName.replace(/[^a-zA-Z0-9 ]/g, "").trim() || "Routine").replace(/\s+/g, "-")}-RoutineX-Report.pdf`}
        />
      </div>
      )}

      {a.justUnlocked && (
        <p className="mt-5 flex items-center gap-2.5 rounded-2xl bg-[#FBBF24]/10 px-4 py-3.5 text-[0.96rem] font-medium text-amber-100" role="status">
          <Check className="h-5 w-5 shrink-0" aria-hidden /> It&apos;s open. Every note and fix is below, and the PDF is ready to save.
        </p>
      )}
      {a.asked && !locked && (
        <p className="mt-5 rounded-2xl bg-white/[0.05] px-4 py-3.5 text-[0.96rem] leading-relaxed text-[#ECEAF1]">
          You asked: <span className="font-semibold text-white">{a.asked.label}</span> {a.asked.answer}
        </p>
      )}

      {a.progression?.isTracked && <div className="mt-6"><SeasonProgress p={a.progression} /></div>}

      <Section title="The judge sheet">
        <div className="rx-card rx-pad"><JudgeRows rows={a.judgeScores} /></div>
      </Section>

      {/* The next thing a dance parent asks. The charts are dance companies', so not for cheer. */}
      {!locked && !isCheer(`${a.style} ${a.entryType}`) && (
        <Section title={`What a ${a.totalScore} is called elsewhere`}>
          <div className="rx-card rx-pad">
            <p className="text-[1.02rem] leading-relaxed text-[#ECEAF1]">{elsewhere(a.totalScore, a.competition)}</p>
            <Link href={`/guides/scoring-by-company?score=${a.totalScore}`} className="rx-link mt-2 inline-flex min-h-11 items-center text-[0.98rem] font-semibold">See all {SCORE_BANDS.length} competitions</Link>
            <p className="rx-note mt-1">From each company&apos;s own rules. Yours is an AI practice score, and a panel may score it differently.</p>
          </div>
        </Section>
      )}

      {locked ? (
        <>
          {free >= 0 && (
            <Section title="One note, open" sub="This is how every moment in the report reads.">
              <OpenMoment note={a.timelineNotes[free]} frame={frames[free]} ratio={a.ratio} zoom={zoom} />
            </Section>
          )}
          <div className="mt-8">
            <SampleUnlock
              videoId={a.id}
              score={a.totalScore}
              sample={a.sample ?? null}
              creditsRemaining={a.creditsRemaining ?? 0}
              framesExpireAt={a.framesExpireAt}
              asked={a.asked}
              role={a.role}
              parentUrl={a.links?.parent}
              parentMessage={parentMessage}
              first={a.firstPrice}
            />
          </div>
        </>
      ) : null}

      {a.improvementPriorities.length > 0 && (
        <Section title="What to fix first" sub={locked ? `${a.improvementPriorities.length} fixes, locked` : "In order of what each one is worth."}>
          <Fixes items={a.improvementPriorities} onLocked={goToUnlock} />
        </Section>
      )}

      {rest.length > 0 && (
        <Section
          title={locked ? "The other moments" : "The moments"}
          sub={locked ? `${rest.length} more notes, locked. The circled spots are from your video.` : a.frames?.length ? "Tap a frame to see it large." : "Times are from your video."}
        >
          <Moments notes={rest} frames={a.frames} ratio={a.ratio} zoom={zoom} onLocked={goToUnlock} />
        </Section>
      )}

      <Section title="What the panel wrote">
        <div className="space-y-3">
          {a.judgeScores.map((row) => (
            <article key={row.category} className="rx-card rx-pad">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-[1.05rem] font-semibold text-white">{row.category}</h3>
                <span className="shrink-0 text-[0.92rem] tabular-nums text-[#A9A7B2]"><span className="font-bold text-white">{row.avg.toFixed(1)}</span> / {row.max}</span>
              </div>
              <p className={`mt-2 text-[0.98rem] leading-relaxed text-[#D9D7E0] ${row.locked ? "max-h-[9.5rem] overflow-hidden" : ""}`}>
                {row.feedback}
                {row.locked && row.feedbackMasked && <>{row.feedback ? " " : ""}<Blurred>{row.feedbackMasked}</Blurred></>}
              </p>
              {row.locked && (
                <button type="button" onClick={goToUnlock} className="-mb-1 mt-2 flex min-h-10 items-center gap-1.5 text-[0.92rem] font-semibold text-[#FCD34D]">
                  <Lock className="h-4 w-4" aria-hidden /> Read all of it
                </button>
              )}
              {row.styleNotes && <p className="mt-3 border-l-2 border-[#C084FC]/50 pl-3 text-[0.92rem] leading-relaxed text-[#C9C6D2]">{row.styleNotes}</p>}
            </article>
          ))}
        </div>
      </Section>

      {!locked && !a.demo && (
        <Section title="What's next">
          <div className="rx-list">
            <NextRow href={again} icon={<RefreshCw />} title="Score the next version" line="Film it again after some practice. The judges tell you what moved." />
            {a.analysisMethod !== "simulated" && (a.practicePlanStatus === "ready" || a.isSeasonMember || !a.inIosApp) && (
              <NextRow
                href={`/practice-plan/${a.id}`}
                icon={<ClipboardList />}
                title={a.practicePlanStatus === "ready" ? "Open the 2-week practice plan" : "Turn it into a 2-week practice plan"}
                line={a.practicePlanStatus === "ready" ? "Built from this judge sheet." : a.isSeasonMember ? "20 to 30 minutes, 4 days a week. Included with Season Member." : "20 to 30 minutes, 4 days a week. $4.99, or included with Season Member."}
              />
            )}
            <NextRow href={`/routines/${a.id}`} icon={<TrendingUp />} title="See this routine's history" line="Every score it has had, side by side." />
          </div>
          <div className="mt-5"><SpotlightUpsell dancerName={named ? a.dancerName : null} compact /></div>
        </Section>
      )}

      {!a.demo && <AppStoreReviewLink />}
      {!a.demo && <DeleteFrames videoId={a.id} />}
      {!a.demo && <DeleteThisRoutine videoId={a.id} name={a.routineName} />}
      <p className="rx-note mt-6 text-center">AI practice score, not an official competition score.</p>

      {locked && <SampleUnlockBar creditsRemaining={a.creditsRemaining ?? 0} first={a.firstPrice} />}
    </div>
  );
}

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="mt-9">
      <h2 className="rx-h2 !text-[1.6rem]">{title}</h2>
      {sub && <p className="mt-0.5 text-[0.92rem] text-[#A9A7B2]">{sub}</p>}
      <div className="mt-3.5">{children}</div>
    </section>
  );
}

function NextRow({ href, icon, title, line }: { href: string; icon: React.ReactNode; title: string; line: string }) {
  return (
    <Link href={href} className="rx-row">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-[#FCD34D] [&>svg]:h-5 [&>svg]:w-5">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="mt-0.5 block text-[0.86rem] leading-snug text-[#A9A7B2]">{line}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-[#85838F]" aria-hidden />
    </Link>
  );
}

/** Frames go on their own after 24 hours; this is for anyone who wants them gone now. */
function DeleteFrames({ videoId }: { videoId: string }) {
  const [state, setState] = useState<"idle" | "sure" | "busy" | "gone">("idle");
  const [failed, setFailed] = useState(false);
  const run = async () => {
    setState("busy");
    setFailed(false);
    const ok = await fetch(`/api/delete-frames?videoId=${videoId}`, { method: "DELETE" }).then((r) => r.ok, () => false);
    setFailed(!ok);
    setState(ok ? "gone" : "sure");
  };
  return (
    <div className="mt-6 text-center text-[0.86rem] text-[#A9A7B2]" data-print-hide>
      {state === "gone" ? (
        <p role="status">The frames are deleted. Your scores and notes are kept.</p>
      ) : state === "idle" ? (
        <button type="button" onClick={() => setState("sure")} className="min-h-10 underline decoration-white/25 underline-offset-4">Delete the video frames now</button>
      ) : (
        <div>
          <p>Delete the still frames for good? Your scores and notes stay.</p>
          {failed && <p role="alert" className="mt-2 text-rose-200">That didn&apos;t go through. Try again.</p>}
          <div className="mt-3 flex justify-center gap-2.5">
            <button type="button" onClick={run} disabled={state === "busy"} className="rx-btn rx-btn-quiet rx-btn-sm">{state === "busy" ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Deleting" /> : "Delete them"}</button>
            <button type="button" onClick={() => setState("idle")} className="rx-btn rx-btn-quiet rx-btn-sm">Keep them</button>
          </div>
        </div>
      )}
      {state === "idle" && <p className="rx-note">They&apos;re deleted automatically within 24 hours.</p>}
    </div>
  );
}

/** The whole routine: frames, score, notes. Anyone can take their dancer's report down without asking us. */
function DeleteThisRoutine({ videoId, name }: { videoId: string; name: string }) {
  const [state, setState] = useState<"closed" | "ask" | "gone">("closed");
  return (
    <div className="mt-3 text-center text-[0.86rem] text-[#A9A7B2]" data-print-hide>
      <button type="button" onClick={() => setState("ask")} className="min-h-10 text-rose-200 underline decoration-rose-200/30 underline-offset-4">Delete this whole routine</button>
      <Sheet open={state !== "closed"} onClose={() => state === "ask" && setState("closed")} title={state === "gone" ? "Routine deleted" : "Delete this routine?"}>
        {state === "gone" ? (
          <p className="rx-sub" role="status">The frames, the score and the notes are gone. Taking you back to your reports.</p>
        ) : (
          <DeleteRoutine
            videoId={videoId}
            name={name}
            onKeep={() => setState("closed")}
            onDeleted={() => {
              setState("gone");
              // replace: Back must not land on a report that is gone.
              setTimeout(() => window.location.replace("/dashboard"), 1500);
            }}
          />
        )}
      </Sheet>
    </div>
  );
}
