"use client";

import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { APP_STORE_ID } from "@/lib/app-store";

/**
 * The always-there App Store review link at the foot of every report, locked
 * or open, for anyone who wants it. Apple only takes a review from somebody
 * who has downloaded the app, so on the web the line says so.
 */
export default function AppStoreReviewLink() {
  const [app, setApp] = useState(false);
  useEffect(() => setApp(document.documentElement.dataset.nativeShell === "ios"), []);
  return (
    <section className="rx-card mt-9 p-5 text-center" data-print-hide>
      <div className="flex justify-center gap-1" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => <Star key={i} className="h-5 w-5 fill-[#FBBF24] text-[#FBBF24]" />)}
      </div>
      <h2 className="mt-2.5 text-[1.05rem] font-semibold text-white">Is RoutineX helping?</h2>
      <p className="mt-1 text-[0.92rem] leading-relaxed text-[#A9A7B2]">
        A 30-second App Store review is how other dance and cheer families find it.{app ? "" : " Get the free app, then tap to rate."}
      </p>
      <a
        href={app ? `itms-apps://apps.apple.com/app/id${APP_STORE_ID}?action=write-review` : `https://apps.apple.com/us/app/routinex-dance-cheer-ai/id${APP_STORE_ID}?action=write-review`}
        target={app ? undefined : "_blank"}
        rel="noopener noreferrer"
        className="rx-btn rx-btn-quiet rx-btn-sm mt-4"
      >
        Review it on the App Store
      </a>
    </section>
  );
}
