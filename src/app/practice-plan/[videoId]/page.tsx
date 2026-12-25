import { redirect, notFound } from "next/navigation";
import { isLockedSample } from "@/lib/sample-report";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { isNativeIosShell } from "@/lib/native-shell";
import { isSeasonMember } from "@/lib/practice-plan";
import PracticePlanClient from "./PracticePlanClient";

export const metadata = {
  title: "Practice Plan — RoutineX",
  description: "Two weeks of drills built from one judge sheet.",
};

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "22tucker22@comcast.net";

export default async function PracticePlanPage({
  params,
}: {
  params: Promise<{ videoId: string }>;
}) {
  const { videoId } = await params;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const serviceClient = await createServiceClient();

  const { data: video } = await serviceClient
    .from("videos")
    .select("id, routine_name, dancer_name, style, entry_type, age_group, status")
    .eq("id", videoId)
    .eq("user_id", user.id)
    .single();

  if (!video || video.status !== "analyzed") notFound();

  // A practice plan is built from the fixes in the report. While the report
  // is still a locked sample, send them back to unlock it first.
  const { data: sampleRow } = await serviceClient
    .from("analyses")
    .select("is_sample, unlocked_at")
    .eq("video_id", videoId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (isLockedSample(sampleRow)) redirect(`/analysis/${videoId}`);

  const { data: plan } = await serviceClient
    .from("practice_plans")
    .select("id, status, content")
    .eq("video_id", videoId)
    .maybeSingle();

  const member =
    user.email === ADMIN_EMAIL || (await isSeasonMember(serviceClient, user.id));

  const again = new URLSearchParams({
    parentVideoId: videoId,
    routineName: video.routine_name ?? "",
    style: video.style ?? "",
    entryType: video.entry_type ?? "",
    ageGroup: video.age_group ?? "",
    ...(video.dancer_name ? { dancerName: video.dancer_name } : {}),
  });

  return (
    <PracticePlanClient
      videoId={videoId}
      routineName={video.routine_name || "this routine"}
      dancerName={video.dancer_name || null}
      initialStatus={plan?.status ?? "none"}
      initialContent={plan?.status === "ready" ? plan.content : null}
      isMember={member}
      inIosApp={await isNativeIosShell()}
      againHref={`/upload?${again}`}
    />
  );
}
