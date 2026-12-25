"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { haptics } from "@/lib/haptics";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/**
 * The one thing this screen is about: choosing the video.
 *
 * Shows the video itself once it is picked (read straight from the phone,
 * nothing is sent), so the person sees they chose the right one, and catches a
 * file this browser cannot open now instead of after filling in the form.
 */
export default function VideoPicker({
  file,
  onPick,
  onProblem,
  onStill,
  disabled,
}: {
  file: File | null;
  onPick: (file: File) => void;
  onProblem: (message: string) => void;
  /** One still from the video, for the screens that follow. Stays on the device. */
  onStill?: (dataUrl: string) => void;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [seconds, setSeconds] = useState<number | null>(null);
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

  useEffect(() => {
    setSeconds(null);
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);

  const take = (f: File | undefined) => {
    if (!f) return;
    // iOS sometimes hands over a video with an empty type; trust the name then.
    if (f.type ? !f.type.startsWith("video/") : !/\.(mov|mp4|m4v|webm|avi|3gp)$/i.test(f.name)) {
      onProblem("That isn't a video. Pick a video of the routine.");
      return;
    }
    haptics.select();
    onPick(f);
  };

  const hint =
    seconds === null
      ? null
      : seconds < 20
        ? `This clip is only ${clock(seconds)}. A full run-through gives the judges more to score.`
        : seconds > 420
          ? `This video is ${clock(seconds)} long. One routine at a time gives the clearest report.`
          : null;

  return (
    <div>
      <button
        type="button"
        className="rx-pick"
        data-drag={drag || undefined}
        data-filled={file ? "" : undefined}
        disabled={disabled}
        onClick={() => {
          haptics.tap();
          input.current?.click();
        }}
        onDragEnter={(e) => { e.preventDefault(); setDrag(true); }}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={(e) => { e.preventDefault(); setDrag(false); }}
        onDrop={(e) => { e.preventDefault(); setDrag(false); if (!disabled) take(e.dataTransfer.files[0]); }}
      >
        {file && url ? (
          <>
            <video
              key={url}
              src={url}
              muted
              playsInline
              preload="metadata"
              tabIndex={-1}
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                if (Number.isFinite(v.duration)) {
                  setSeconds(v.duration);
                  // A frame from the dance, not the walk-on. Also makes iOS paint one.
                  v.currentTime = Math.min(v.duration * 0.35, 40);
                }
              }}
              onSeeked={(e) => {
                const v = e.currentTarget;
                if (!onStill || !v.videoWidth) return;
                try {
                  const c = document.createElement("canvas");
                  const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
                  c.width = Math.round(v.videoWidth * k);
                  c.height = Math.round(v.videoHeight * k);
                  c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
                  onStill(c.toDataURL("image/jpeg", 0.72));
                } catch {
                  /* only decoration */
                }
              }}
              onError={() => onProblem("This video can't be opened here. Try one saved in your photos, or export it as an MP4 or MOV.")}
            />
            <span className="rx-pick-bar">
              <span className="min-w-0 truncate">{seconds !== null ? `Ready · ${clock(seconds)}` : "Opening your video…"}</span>
              <span className="rx-pick-change">Change</span>
            </span>
          </>
        ) : (
          <span className="rx-pick-empty">
            <span className="rx-pick-plus"><Plus aria-hidden strokeWidth={2.2} /></span>
            <span className="text-[1.12rem] font-semibold text-white">Tap to choose your video</span>
            <span className="text-sm text-[#A9A7B2]">One full run-through, filmed on any phone</span>
          </span>
        )}
      </button>
      <input
        ref={input}
        type="file"
        accept="video/*"
        className="hidden"
        aria-label="Choose your video"
        disabled={disabled}
        onChange={(e) => {
          take(e.target.files?.[0]);
          e.target.value = ""; // picking the same video again still counts
        }}
      />
      {hint && <p className="mt-2 text-sm text-amber-200/90">{hint}</p>}
    </div>
  );
}
