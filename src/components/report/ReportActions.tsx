"use client";

import { useState } from "react";
import { Check, FileText, Link2, Loader2, Share2 } from "lucide-react";
import Sheet from "@/components/app/Sheet";
import { haptics } from "@/lib/haptics";
import { shareLink, shareOrSaveFile } from "@/lib/share";
import { track } from "@/lib/track";

/**
 * Share the score, and the PDF.
 *
 * Share used to send the address of the report itself, which only its owner
 * can open, so every friend, teacher and grandparent landed on a log-in page.
 * It now sends a public page with the score and judge sheet and no name,
 * picture or age on it, or a picture of the same made for stories.
 */
export default function ReportActions({
  videoId, line, scoreUrl, cardUrl, pdf, fileName,
}: {
  videoId: string;
  /** "Lyrical solo: 279 out of 300, High Gold" */
  line: string;
  scoreUrl: string | null;
  cardUrl: string | null;
  /** The full report can be saved as a PDF. */
  pdf: boolean;
  fileName: string;
}) {
  const [sheet, setSheet] = useState<"share" | "pdf" | null>(null);
  const [copied, setCopied] = useState(false);
  const [card, setCard] = useState<File | null>(null);
  const [cardFailed, setCardFailed] = useState(false);
  const [doc, setDoc] = useState<File | null>(null);
  const [making, setMaking] = useState(false);
  const [error, setError] = useState("");

  const openShare = () => {
    haptics.tap();
    setSheet("share");
    if (card || !cardUrl) return;
    // Fetched now so the picture is ready when they tap.
    fetch(cardUrl)
      .then(async (r) => (r.ok ? new File([await r.blob()], "routinex-score.png", { type: "image/png" }) : Promise.reject(new Error("card"))))
      .then(setCard)
      .catch(() => setCardFailed(true));
  };

  const sendLink = async () => {
    if (!scoreUrl) return;
    const out = await shareLink({ title: "RoutineX", text: `${line}. Scored by RoutineX.`, url: scoreUrl });
    if (out === "shared" || out === "copied") track("score_shared", { as: "link" });
    if (out === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2600);
    }
  };

  const sendCard = async () => {
    if (!card) return;
    const out = await shareOrSaveFile(card);
    if (out === "shared") track("score_shared", { as: "picture" });
  };

  const makePdf = async () => {
    haptics.tap();
    setError("");
    if (doc) return setSheet("pdf");
    setMaking(true);
    try {
      const r = await fetch(`/api/report-pdf?videoId=${videoId}`);
      if (!r.ok) throw new Error(String(r.status));
      const file = new File([await r.blob()], fileName, { type: "application/pdf" });
      setDoc(file);
      // A mouse means a computer: just save it. A phone gets a tap to share.
      if (window.matchMedia("(pointer: fine)").matches) await shareOrSaveFile(file);
      else setSheet("pdf");
    } catch {
      setError("The PDF didn't come through. Try again in a moment.");
    } finally {
      setMaking(false);
    }
  };

  return (
    <div data-print-hide>
      <div className="flex gap-2.5">
        {scoreUrl && (
          <button type="button" onClick={openShare} className="rx-btn rx-btn-quiet rx-btn-sm flex-1"><Share2 className="h-4 w-4" aria-hidden /> Share the score</button>
        )}
        {pdf && (
          <button type="button" onClick={makePdf} disabled={making} className="rx-btn rx-btn-quiet rx-btn-sm flex-1">
            {making ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Making the PDF</> : <><FileText className="h-4 w-4" aria-hidden /> Save as PDF</>}
          </button>
        )}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-rose-200">{error}</p>}

      <Sheet open={sheet === "share"} onClose={() => setSheet(null)} title="Share the score">
        <p className="rx-sub mt-1 !text-[0.92rem]">Shows the score and judge sheet. No name, no age, no picture of the dancer.</p>
        {cardUrl && !cardFailed && (
          <div className="mx-auto mt-4 flex aspect-[9/16] h-[min(44svh,26rem)] items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-black">
            {card ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={URL.createObjectURL(card)} alt={line} className="h-full w-full object-cover" />
            ) : (
              <Loader2 className="h-6 w-6 animate-spin text-white/60" aria-label="Drawing the picture" />
            )}
          </div>
        )}
        <div className="mt-5 grid gap-2.5">
          {cardUrl && !cardFailed && <button type="button" onClick={sendCard} disabled={!card} className="rx-btn rx-btn-main rx-block"><Share2 className="h-5 w-5" aria-hidden /> Share the picture</button>}
          <button type="button" onClick={sendLink} className="rx-btn rx-btn-quiet rx-block">
            {copied ? <><Check className="h-5 w-5" aria-hidden /> Link copied</> : <><Link2 className="h-5 w-5" aria-hidden /> Send a link</>}
          </button>
        </div>
      </Sheet>

      <Sheet open={sheet === "pdf"} onClose={() => setSheet(null)} title="Your PDF is ready">
        <p className="rx-sub mt-1">Save it to Files, print it, or send it to the teacher.</p>
        <button type="button" onClick={() => doc && void shareOrSaveFile(doc)} className="rx-btn rx-btn-main rx-block mt-5"><FileText className="h-5 w-5" aria-hidden /> Save or send the PDF</button>
      </Sheet>
    </div>
  );
}
