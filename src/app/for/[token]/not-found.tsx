import Link from "next/link";
import Missing from "@/components/stage/Missing";

export default function ParentLinkNotFound() {
  return (
    <Missing title="This link doesn't open a report" line="Part of it may have been cut off. Ask your dancer to send it again with the Ask a parent button, or to forward the whole message.">
      <Link href="/sample-analysis" className="st-btn st-btn-sunset justify-center">See a sample report</Link>
      <Link href="/support" className="st-btn st-btn-ghost justify-center">Get help</Link>
    </Missing>
  );
}
