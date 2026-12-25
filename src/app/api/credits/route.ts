import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getUserCredits, isIntroOfferEligible, grantFreeCreditIfNew, isSampleRun } from "@/lib/credits";
import { readRole } from "@/lib/user-role";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const serviceClient = await createServiceClient();
    // Free first analysis safety net (signup call may have been dropped).
    await grantFreeCreditIfNew(serviceClient, user.id, user.email).catch(() => {});
    const credits = await getUserCredits(serviceClient, user.id, user.email);
    // Lets the upload page show the right next price (99¢ intro vs $1.99)
    // BEFORE the parent fills out the whole form.
    const introEligible = credits.hasCredits
      ? false
      : await isIntroOfferEligible(serviceClient, user.id, user.email);

    // The next report on this account is the free sample, not a paid one.
    const sampleNext = credits.hasCredits ? await isSampleRun(serviceClient, user.id, user.email) : false;


    // Out of reports with a sample still locked: opening that one is the next
    // step, so the upload screen can point at it by name.
    let lockedReport: { videoId: string; score: number; name: string } | null = null;
    if (!credits.hasCredits) {
      const { data: locked } = await serviceClient
        .from("analyses")
        .select("video_id, total_score, videos(routine_name, dancer_name)")
        .eq("user_id", user.id)
        .eq("is_sample", true)
        .is("unlocked_at", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const v = locked?.videos as unknown as { routine_name?: string | null; dancer_name?: string | null } | null | undefined;
      if (locked) lockedReport = { videoId: locked.video_id, score: locked.total_score, name: v?.dancer_name || v?.routine_name || "your routine" };
    }

    return NextResponse.json({ ...credits, introEligible, sampleNext, lockedReport, role: readRole(user.user_metadata) });
  } catch (err) {
    console.error("Credits API error:", err);
    return NextResponse.json(
      { error: "Failed to fetch credits" },
      { status: 500 }
    );
  }
}
