import type { Metadata } from "next";
import { notFound } from "next/navigation";
import JudgeRows from "@/components/app/JudgeRows";
import ScoreScale from "@/components/app/ScoreScale";
import { distanceLine } from "@/lib/award";
import { isIntroOfferEligible } from "@/lib/credits";
import { loadSharedRoutine } from "@/lib/shared-score";
import { routineKind } from "@/lib/routine-kind";
import { readLink } from "@/lib/signed-link";
import { createServiceClient } from "@/lib/supabase/server";
import ForParentClient from "./ForParentClient";

export const dynamic = "force-dynamic";

// No name in the title or preview: this shows up in message threads.
export const metadata: Metadata = {
  title: "Open a RoutineX report",
  description: "A dance or cheer routine has been scored. See the score and open the full report.",
  robots: { index: false, follow: false },
};

/**
 * The page a dancer sends to whoever has the card. Says who asked, shows the
 * real score and judge sheet, says exactly what opens, takes one payment. No
 * account, no app, no pictures of the dancer.
 */
export default async function ForParentPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ session_id?: string }> }) {
  const { token } = await params;
  const { session_id } = await searchParams;
  const videoId = readLink("parent", token);
  const r = videoId ? await loadSharedRoutine(videoId) : null;
  if (!r) notFound();

  const who = r.who ?? "Your dancer";
  return (
    <div className="rx-screen !max-w-[34rem]">
      <p className="rx-sub">{r.who ? `${r.who} asked you to open this` : "You've been asked to open this"}</p>
      <h1 className="rx-h1 mt-1.5">
        {who}&apos;s {(routineKind(r.style, r.entryType) || "routine").toLowerCase()} scored {r.score}
      </h1>
      <p className="rx-sub mt-2.5">
        {r.award}, {distanceLine(r.score).replace(/^The/, "the")}. {r.locked ? "The full report shows why, and what to fix first." : ""}
      </p>
      <div className="mt-6"><ScoreScale score={r.score} /></div>

      <ForParentClient
        token={token}
        sessionId={session_id && /^cs_[A-Za-z0-9_]{10,200}$/.test(session_id) ? session_id : null}
        open={!r.locked}
        who={r.who}
        noteCount={r.noteCount}
        fixCount={r.fixCount}
        first={r.locked && (await isIntroOfferEligible(await createServiceClient(), r.userId))}
      />

      {r.categories.length > 0 && (
        <section className="rx-card rx-pad mt-5">
          <h2 className="rx-h2 mb-4">The judge sheet</h2>
          <JudgeRows rows={r.categories} />
        </section>
      )}

      <section className="mt-6 space-y-3 text-[0.95rem] leading-relaxed text-[#C9C6D2]">
        <h2 className="rx-h2 text-white">What RoutineX is</h2>
        <p>Three AI judges score a dance or cheer routine out of 300, the way a competition panel does, then point to the exact moments that cost points. Families use it between competitions to know what to practice.</p>
        <p>The video never leaves the phone. Only still frames are read, and they&apos;re deleted within 24 hours. It&apos;s an AI practice score, not an official competition score.</p>
      </section>
    </div>
  );
}
