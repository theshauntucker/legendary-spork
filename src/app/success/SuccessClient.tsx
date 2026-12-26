"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Check, ChevronRight, Plus } from "lucide-react";
import GetTheApp from "@/components/app/GetTheApp";
import { haptics } from "@/lib/haptics";

/**
 * After paying on the website without a locked report to go back to.
 * (With one, the server has already opened it and sent the person there.)
 */
export default function SuccessClient({ sessionId, reports, member }: { sessionId?: string; reports: number; member: boolean }) {
  useEffect(() => haptics.success(), []);
  return (
    <div className="rx-screen">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#9333EA] via-[#EC4899] to-[#F59E0B]"><Check className="h-7 w-7 text-white" strokeWidth={3} aria-hidden /></span>
      <h1 className="rx-h1 mt-5">{member ? "Welcome, Season Member" : "Payment received"}</h1>
      <p className="rx-sub mt-2">
        {reports > 0
          ? `You have ${reports} full ${reports === 1 ? "report" : "reports"} ready to use. ${member ? "Practice plans are included." : "They never expire."}`
          : "Your reports are being added now. It takes a few seconds."}
      </p>
      <Link href="/upload" className="rx-btn rx-btn-main rx-block mt-6"><Plus className="h-5 w-5" aria-hidden /> Score a routine</Link>
      <Link href={sessionId ? `/dashboard?session_id=${sessionId}` : "/dashboard"} className="rx-list rx-row mt-3.5">
        <span className="flex-1 font-medium">My reports</span>
        <ChevronRight className="h-5 w-5 text-[#85838F]" aria-hidden />
      </Link>
      <div className="mt-3.5"><GetTheApp from="success" title="Use it on your phone" line="Same login. Everything you bought is already there." /></div>
      <p className="rx-note mt-6">A receipt is on its way to your email. Something not right? <Link href="/support" className="underline underline-offset-2">Tell us</Link> and we fix it.</p>
    </div>
  );
}
