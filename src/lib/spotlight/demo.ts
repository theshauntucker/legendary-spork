/**
 * Generated stage photographs (AI figures, no real dancer) run through the
 * real on-device pose tracker. Every number printed on them is measured by
 * landmarks.ts from the detected pose, exactly as a paid report is. Used on
 * the marketing pages until — and beside — the full public sample report.
 *
 * Dec 13 2026: the photographs are shown as photographs again (Shaun's call).
 * From Oct 24 to Dec 13 they were flattened to black cut-outs. The poses in
 * demo-poses.json were tracked on these exact files, so the lines only sit on
 * the body if the files in /public/stage stay the originals: never re-crop,
 * resize to another aspect, or regenerate one without re-running the tracker.
 * Every frame carries the "Demo · AI-generated figure" label wherever it is
 * shown. Keep that label.
 *
 * Dec 24 2026: the numbers in this copy were re-measured after angles started
 * accounting for the photo's shape (see square() in landmarks.ts). geometry.test.ts
 * checks every one of them against the pose, so copy and geometry cannot drift.
 */
import type { Pose } from "./landmarks";
import type { Annotation } from "./types";
import raw from "./demo-poses.json";

type RawDemo = Record<string, { src: string; w: number; h: number; pose: Pose }>;
const R = raw as unknown as RawDemo;

export interface DemoFrame {
  key: string;
  /** `${base}-${width}` — pair with .webp/.jpg */
  src: string;
  w: number;
  h: number;
  pose: Pose;
  title: string;
  skill: string;
  analysis: string;
  annotations: Annotation[];
}

export const DEMO_FRAMES: DemoFrame[] = [
  {
    key: "developpe",
    ...R.developpe,
    title: "Développé — the top of the line",
    skill: "Développé à la seconde, held on a straight supporting leg.",
    analysis: "The working leg reads 134° from straight down, well above the hip line, which is what the judges reward. The supporting knee holds at 173°. The one note: the working knee is 170°, not quite straight, so the line stops two inches short of where the foot could be.",
    annotations: [
      { type: "extend", chain: "right_leg", status: "good", label: "134° — above the hip line" },
      { type: "angle", joint: "right_knee", status: "fix", ideal: 180, label: "finish the knee" },
      { type: "angle", joint: "left_knee", status: "good" },
    ],
  },
  {
    key: "leap",
    ...R.leap,
    title: "Grand jeté — the apex",
    skill: "Grand jeté, caught at the top of the arc.",
    analysis: "A 173° split in the air with the front leg straight at 177°. The back knee is 170°: it is the first thing a judge sees from the side, and straightening it is worth more than any extra inch of height. The ghost line shows where that back leg sits when the knee finishes.",
    annotations: [
      { type: "line", from: "left_ankle", to: "right_ankle", status: "note", label: "173° split" },
      { type: "angle", joint: "left_knee", status: "fix", ideal: 180, label: "back knee" },
      { type: "ghost", chain: "left_leg", targetElevation: 110, status: "fix", label: "back leg, knee straight" },
    ],
  },
  {
    key: "tilt",
    ...R.tilt,
    title: "Tilt — the top of the line",
    skill: "Tilt kick on a straight supporting leg.",
    analysis: "The kicking leg reads 170° from straight down with both knees at 173° — this is a line the judges score. The torso tips 75° to make room for it, which is the trade a tilt asks for; the arm on the lifted side stays long through the fingertips. Nothing to fix here. This is the frame to put on the fridge.",
    annotations: [
      { type: "extend", chain: "left_leg", status: "good", label: "170° — nearly straight up" },
      { type: "angle", joint: "right_knee", status: "good", label: "supporting knee" },
      { type: "extend", chain: "left_arm", status: "good", label: "long through the fingers" },
    ],
  },
  {
    key: "toetouch",
    ...R.toetouch,
    title: "Toe touch — the apex",
    skill: "Toe touch, arms in a high V, side view.",
    analysis: "The lead leg is at 84° from straight down and the knees are 167° and 177° — the judges will see the softer knee first. The torso tips 23° toward the lead leg, so the next rep is about rolling the hips under and keeping the chest tall. The arms hold a clean V. The corrected line shows the lead leg level, with the knee finished.",
    annotations: [
      { type: "angle", joint: "left_knee", status: "fix", ideal: 180, label: "finish the knee" },
      { type: "ghost", chain: "right_leg", targetElevation: 92, status: "fix", label: "lead leg, knee locked" },
      { type: "plumb", at: "hip_center", status: "note", label: "23° lean" },
    ],
  },
  {
    key: "landing",
    ...R.landing,
    title: "The landing",
    skill: "Landing from a jump in a deep plié, arms in second.",
    analysis: "This is the frame judges watch hardest and parents never film. The knees are 90° and 63° — the right side is taking more of the landing, which is why one hip reads lower than the other. Shoulders are level (within 1°) and the arms are held, which saves the picture. The fix is in the preparation, not the landing: equal push off both feet.",
    annotations: [
      { type: "angle", joint: "right_knee", status: "fix", label: "taking the landing" },
      { type: "angle", joint: "left_knee", status: "note" },
      { type: "level", pair: "shoulders", status: "good", label: "shoulders level" },
    ],
  },
];
