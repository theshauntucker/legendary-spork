import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import GetTheApp from "@/components/app/GetTheApp";
import JudgeRows from "@/components/app/JudgeRows";
import ScoreScale from "@/components/app/ScoreScale";
import { distanceLine } from "@/lib/award";
import { loadSharedRoutine } from "@/lib/shared-score";
import { routineKind } from "@/lib/routine-kind";
import { readLink } from "@/lib/signed-link";
import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const load = cache(async (token: string) => {
  const videoId = readLink("score", token);
  return videoId ? loadSharedRoutine(videoId) : null;
});

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const r = await load(token);
  if (!r) return { title: "Score not found", robots: { index: false, follow: false } };
  const title = `${routineKind(r.style, r.entryType) || "Routine"}: ${r.score} out of 300, ${r.award}`;
  const description = "Scored by RoutineX. See what your routine would score: the first one is free.";
  const image = `/api/score-card/${token}?size=preview`;
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/**
 * A score somebody chose to share. Public, so it carries the score and the
 * judge sheet and nothing that points at a child: no name, no age division,
 * no routine title, no frames.
 */
export default async function SharedScorePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const r = await load(token);
  if (!r) notFound();

  // The sharer's own invite code, so a friend who joins counts for them.
  let ref = "";
  try {
    const svc = await createServiceClient();
    const { data } = await svc.rpc("get_or_create_referral_code", { p_user_id: r.userId });
    if (typeof data === "string" && /^[A-Z0-9-]{3,24}$/i.test(data)) ref = data;
  } catch {
    /* the page works without it */
  }

  return (
    <div className="rx-screen !max-w-[34rem]">
      <p className="rx-sub">{routineKind(r.style, r.entryType) || "Routine"}</p>
      <div className="mt-1 flex items-end gap-3">
        <h1 className="font-[family-name:var(--font-display)] text-[6.4rem] font-semibold leading-[0.9] tracking-[-0.04em] tabular-nums">{r.score}</h1>
        <span className="pb-3 text-lg text-[#A9A7B2]">out of 300</span>
      </div>
      <p className="mt-4 font-[family-name:var(--font-display)] text-[2rem] font-semibold leading-tight text-[#FCD34D]">{r.award}</p>
      <p className="rx-sub mt-0.5">{distanceLine(r.score)}</p>
      <div className="mt-6"><ScoreScale score={r.score} /></div>

      {r.categories.length > 0 && (
        <section className="rx-card rx-pad mt-6">
          <h2 className="rx-h2 mb-4">The judge sheet</h2>
          <JudgeRows rows={r.categories} />
        </section>
      )}

      <section className="rx-card rx-card-lit rx-pad mt-5">
        <h2 className="rx-h2">What would your routine score?</h2>
        <p className="rx-sub mt-1.5">Film one run-through on a phone. Three AI judges score it out of 300 in minutes. Dance and cheer.</p>
        <Link href={`/signup${ref ? `?ref=${ref}` : ""}`} className="rx-btn rx-btn-main rx-block mt-4">Score your first routine free</Link>
        <GetTheApp from="shared_score" line="Score routines from your phone" className="mt-3" />
      </section>
      <p className="rx-note mt-5 text-center">AI practice score, not an official competition score.</p>
    </div>
  );
}
