"use client";

import Link from "next/link";
import { useState } from "react";
import { CONSENT_TEXT, WHO_CHOICES } from "@/lib/consent";
import type { UserRole } from "@/lib/user-role";

/** Who is in the video, and the one line that person can truthfully confirm. */
export default function ConsentCheck({
  who,
  onWho,
  checked,
  onChecked,
  disabled,
}: {
  who: UserRole | null;
  onWho: (r: UserRole) => void;
  checked: boolean;
  onChecked: (v: boolean) => void;
  disabled?: boolean;
}) {
  // Known from sign up: go straight to the line, with a way to change it.
  const [picking, setPicking] = useState(false);
  const showChoice = !who || picking;

  return (
    <div>
      {showChoice && (
        <>
          <p className="rx-label mb-1.5" id="who-label">Who&apos;s in the video?</p>
          <div className="rx-seg" role="radiogroup" aria-labelledby="who-label">
            {WHO_CHOICES.map((c) => (
              <button
                key={c.role}
                type="button"
                role="radio"
                aria-checked={who === c.role}
                disabled={disabled}
                onClick={() => {
                  onWho(c.role);
                  setPicking(true);
                }}
              >
                {c.label}
              </button>
            ))}
          </div>
        </>
      )}
      {who && (
        <label className={`flex cursor-pointer items-start gap-3 ${showChoice ? "mt-3" : ""}`}>
          <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChecked(e.target.checked)} className="rx-check" />
          <span className="text-[0.86rem] leading-relaxed text-[#C9C6D2]">
            {CONSENT_TEXT[who]} Frames are deleted within 24 hours.{" "}
            <Link href="/privacy" className="underline underline-offset-2">Privacy</Link>
            {!showChoice && (
              <>
                {" · "}
                <button
                  type="button"
                  className="underline underline-offset-2"
                  onClick={(e) => {
                    e.preventDefault();
                    setPicking(true);
                  }}
                >
                  Not right?
                </button>
              </>
            )}
          </span>
        </label>
      )}
    </div>
  );
}
