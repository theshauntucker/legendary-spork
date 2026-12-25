import Link from "next/link";
import Missing from "@/components/stage/Missing";

export default function ScoreNotFound() {
  return (
    <Missing title="This score isn't here" line="The link may have been cut off, or the routine was deleted.">
      <Link href="/signup?ref=score-link" className="st-btn st-btn-sunset justify-center">Score my first routine free</Link>
      <Link href="/sample-analysis" className="st-btn st-btn-ghost justify-center">See a sample report</Link>
    </Missing>
  );
}
