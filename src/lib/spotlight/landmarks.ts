/**
 * RoutineX Spotlight — pose geometry.
 *
 * Shared by the browser (MediaPipe runs on-device, frames never leave the
 * phone until the parent approves) and the server (key-moment selection,
 * annotation rendering, PDF). Everything here is pure math on normalized
 * landmark coordinates, so the numbers printed on a report are MEASURED
 * from the dancer's own frame — never invented by a model.
 *
 * Landmarks follow the MediaPipe Pose 33-point topology:
 * https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker
 */

export type Landmark = [x: number, y: number, z: number, visibility: number];
export type Pose = Landmark[]; // 33 entries

export const LM = {
  nose: 0,
  left_eye_inner: 1, left_eye: 2, left_eye_outer: 3,
  right_eye_inner: 4, right_eye: 5, right_eye_outer: 6,
  left_ear: 7, right_ear: 8,
  mouth_left: 9, mouth_right: 10,
  left_shoulder: 11, right_shoulder: 12,
  left_elbow: 13, right_elbow: 14,
  left_wrist: 15, right_wrist: 16,
  left_pinky: 17, right_pinky: 18,
  left_index: 19, right_index: 20,
  left_thumb: 21, right_thumb: 22,
  left_hip: 23, right_hip: 24,
  left_knee: 25, right_knee: 26,
  left_ankle: 27, right_ankle: 28,
  left_heel: 29, right_heel: 30,
  left_foot_index: 31, right_foot_index: 32,
} as const;

export type LandmarkName = keyof typeof LM;

/** Bone list used for the faint skeleton overlay. */
export const BONES: Array<[LandmarkName, LandmarkName]> = [
  ["left_shoulder", "right_shoulder"],
  ["left_hip", "right_hip"],
  ["left_shoulder", "left_hip"],
  ["right_shoulder", "right_hip"],
  ["left_shoulder", "left_elbow"],
  ["left_elbow", "left_wrist"],
  ["right_shoulder", "right_elbow"],
  ["right_elbow", "right_wrist"],
  ["left_hip", "left_knee"],
  ["left_knee", "left_ankle"],
  ["left_ankle", "left_heel"],
  ["left_heel", "left_foot_index"],
  ["left_ankle", "left_foot_index"],
  ["right_hip", "right_knee"],
  ["right_knee", "right_ankle"],
  ["right_ankle", "right_heel"],
  ["right_heel", "right_foot_index"],
  ["right_ankle", "right_foot_index"],
];

export type Pt = { x: number; y: number };

export function pt(pose: Pose, name: LandmarkName): Pt {
  const l = pose[LM[name]];
  return { x: l[0], y: l[1] };
}

export function vis(pose: Pose, name: LandmarkName): number {
  return pose[LM[name]]?.[3] ?? 0;
}

/**
 * Landmarks are fractions of the frame: x of its width, y of its height. On
 * anything but a square video those are two different units, so an angle taken
 * straight from them is wrong (a leg at a true 45° reads 61° on a vertical
 * phone video and 29° on a landscape one). Put every point through this
 * before measuring; `aspect` is frame width / height.
 *
 * Until Dec 24 2026 nothing did, and every degree on a Spotlight report was
 * off by however far the video was from square.
 */
export function square(p: Pt, aspect: number): Pt {
  return { x: p.x * aspect, y: p.y };
}

/** Width / height with a safe fallback for frames saved without a size. */
export function frameAspect(w?: number | null, h?: number | null): number {
  return w && h && w > 0 && h > 0 ? w / h : 1;
}

export function mid(a: Pt, b: Pt): Pt {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function dist(a: Pt, b: Pt): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Interior angle at vertex B of triangle A-B-C, in degrees (0..180). */
export function angleAt(a: Pt, b: Pt, c: Pt): number {
  const abx = a.x - b.x, aby = a.y - b.y;
  const cbx = c.x - b.x, cby = c.y - b.y;
  const dot = abx * cbx + aby * cby;
  const m = Math.hypot(abx, aby) * Math.hypot(cbx, cby);
  if (m === 0) return 0;
  return (Math.acos(Math.max(-1, Math.min(1, dot / m))) * 180) / Math.PI;
}

/** Angle of vector a→b from "straight down" (0 = down, 90 = horizontal, 180 = up). */
export function elevationFromDown(a: Pt, b: Pt): number {
  const dx = b.x - a.x, dy = b.y - a.y; // y grows downward in image space
  const down = { x: 0, y: 1 };
  const m = Math.hypot(dx, dy);
  if (m === 0) return 0;
  return (Math.acos(Math.max(-1, Math.min(1, (dx * down.x + dy * down.y) / m))) * 180) / Math.PI;
}

/** Signed tilt of segment a→b from horizontal, degrees. Positive = b is lower than a. */
export function tiltFromHorizontal(a: Pt, b: Pt): number {
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
}

/**
 * How far a left/right pair is from level, -90..90. A dancer facing the camera
 * has her left side on the image's right, so the raw angle comes out near ±180
 * for perfectly level shoulders; fold it so level reads 0 either way.
 */
export function offLevel(a: Pt, b: Pt): number {
  const t = tiltFromHorizontal(a, b);
  return t > 90 ? t - 180 : t < -90 ? t + 180 : t;
}

/** Signed lean of segment bottom→top from vertical, degrees. */
export function leanFromVertical(bottom: Pt, top: Pt): number {
  return (Math.atan2(top.x - bottom.x, bottom.y - top.y) * 180) / Math.PI;
}

export const JOINTS = {
  left_knee: ["left_hip", "left_knee", "left_ankle"],
  right_knee: ["right_hip", "right_knee", "right_ankle"],
  left_hip: ["left_shoulder", "left_hip", "left_knee"],
  right_hip: ["right_shoulder", "right_hip", "right_knee"],
  left_elbow: ["left_shoulder", "left_elbow", "left_wrist"],
  right_elbow: ["right_shoulder", "right_elbow", "right_wrist"],
  left_shoulder: ["left_hip", "left_shoulder", "left_elbow"],
  right_shoulder: ["right_hip", "right_shoulder", "right_elbow"],
  left_ankle: ["left_knee", "left_ankle", "left_foot_index"],
  right_ankle: ["right_knee", "right_ankle", "right_foot_index"],
} as const satisfies Record<string, readonly [LandmarkName, LandmarkName, LandmarkName]>;

export type JointName = keyof typeof JOINTS;

export const CHAINS = {
  left_leg: ["left_hip", "left_knee", "left_ankle"],
  right_leg: ["right_hip", "right_knee", "right_ankle"],
  left_arm: ["left_shoulder", "left_elbow", "left_wrist"],
  right_arm: ["right_shoulder", "right_elbow", "right_wrist"],
  spine: ["hip_center", "shoulder_center"],
} as const;

export type ChainName = keyof typeof CHAINS;

/** Per-frame measurements. All angles in degrees, all lengths normalized to body height, all shape-corrected. */
export interface FrameMetrics {
  jointAngles: Record<JointName, number>;
  /** 0 = leg hanging straight down, 90 = horizontal, >90 = above hip line. */
  legElevation: { left: number; right: number };
  /** Angle between the two legs measured at hip center (split = ~180). */
  splitAngle: number;
  /** Arm elevation from "hanging down": 90 = horizontal, 180 = straight up. */
  armElevation: { left: number; right: number };
  /** Signed lean of the torso from vertical. Positive = leaning toward image right. */
  torsoLean: number;
  /** Signed tilt of the shoulder line and hip line from horizontal. */
  shoulderTilt: number;
  hipTilt: number;
  /** Head offset from the shoulder centre, as a fraction of body height. */
  headOffset: number;
  /** Vertical position of the hip centre (0 top .. 1 bottom of frame). Lower = higher jump. */
  hipY: number;
  /** Estimated body height in normalized image units (shoulder→ankle). */
  bodyHeight: number;
  /** Which leg is carrying weight (lower ankle), or "both". */
  support: "left" | "right" | "both";
  /** Approx. facing: shoulder width over body height. Small = profile/turning. */
  facing: number;
  /** Mean visibility of the 12 major joints — tracking confidence. */
  confidence: number;
}

const MAJOR: LandmarkName[] = [
  "left_shoulder", "right_shoulder", "left_elbow", "right_elbow", "left_wrist", "right_wrist",
  "left_hip", "right_hip", "left_knee", "right_knee", "left_ankle", "right_ankle",
];

/** @param aspect width / height of the frame the pose was tracked on. Required: see square(). */
export function computeMetrics(pose: Pose, aspect: number): FrameMetrics {
  const P = (n: LandmarkName) => square(pt(pose, n), aspect);
  const shoulderC = mid(P("left_shoulder"), P("right_shoulder"));
  const hipC = mid(P("left_hip"), P("right_hip"));
  const lowAnkle = Math.max(P("left_ankle").y, P("right_ankle").y);
  const bodyHeight = Math.max(0.05, Math.abs(lowAnkle - shoulderC.y) + dist(shoulderC, mid(P("left_ear"), P("right_ear"))));

  const jointAngles = Object.fromEntries(
    (Object.keys(JOINTS) as JointName[]).map((j) => {
      const [a, b, c] = JOINTS[j];
      return [j, round1(angleAt(P(a), P(b), P(c)))];
    })
  ) as Record<JointName, number>;

  const legElevation = {
    left: round1(elevationFromDown(P("left_hip"), P("left_ankle"))),
    right: round1(elevationFromDown(P("right_hip"), P("right_ankle"))),
  };
  const armElevation = {
    left: round1(elevationFromDown(P("left_shoulder"), P("left_wrist"))),
    right: round1(elevationFromDown(P("right_shoulder"), P("right_wrist"))),
  };

  const la = P("left_ankle"), ra = P("right_ankle");
  const ankleGap = Math.abs(la.y - ra.y) / bodyHeight;
  const support: FrameMetrics["support"] = ankleGap < 0.08 ? "both" : la.y > ra.y ? "left" : "right";

  return {
    jointAngles,
    legElevation,
    splitAngle: round1(angleAt(la, hipC, ra)),
    armElevation,
    torsoLean: round1(leanFromVertical(hipC, shoulderC)),
    shoulderTilt: round1(offLevel(P("left_shoulder"), P("right_shoulder"))),
    hipTilt: round1(offLevel(P("left_hip"), P("right_hip"))),
    headOffset: round3((P("nose").x - shoulderC.x) / bodyHeight),
    hipY: round3(hipC.y),
    bodyHeight: round3(bodyHeight),
    support,
    facing: round3(dist(P("left_shoulder"), P("right_shoulder")) / bodyHeight),
    confidence: round3(MAJOR.reduce((s, n) => s + vis(pose, n), 0) / MAJOR.length),
  };
}

export function round1(n: number) { return Math.round(n * 10) / 10; }
export function round3(n: number) { return Math.round(n * 1000) / 1000; }

/** Axis-aligned bounding box of a pose in normalized coords, padded. */
export function poseBox(pose: Pose, pad = 0.12): { x: number; y: number; w: number; h: number } {
  let minX = 1, minY = 1, maxX = 0, maxY = 0;
  for (const [x, y, , v] of pose) {
    if (v < 0.3) continue;
    if (x < minX) minX = x; if (y < minY) minY = y;
    if (x > maxX) maxX = x; if (y > maxY) maxY = y;
  }
  if (maxX <= minX || maxY <= minY) return { x: 0, y: 0, w: 0, h: 0 };
  const pw = (maxX - minX) * pad, ph = (maxY - minY) * pad;
  return {
    x: Math.max(0, minX - pw), y: Math.max(0, minY - ph),
    w: Math.min(1, maxX + pw) - Math.max(0, minX - pw),
    h: Math.min(1, maxY + ph) - Math.max(0, minY - ph),
  };
}

export function poseCenter(pose: Pose): Pt {
  return mid(pt(pose, "left_hip"), pt(pose, "right_hip"));
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/** Part of a frame to show, in fractions of the frame. */
export interface Crop { x: number; y: number; w: number; h: number }
export const FULL_FRAME: Crop = { x: 0, y: 0, w: 1, h: 1 };

/**
 * Frame each moment on the dancer instead of the whole stage. Filmed from the
 * seats she is often a third of the picture, and on a phone the coaching lines
 * came out a few millimetres long. One size for the whole report (so she does
 * not grow and shrink from moment to moment), centred on her in each frame.
 *
 * `poses` maps frame index → pose + aspect. Frames without a pose are skipped.
 */
export function dancerCrops(items: Array<{ i: number; pose: Pose | null; aspect: number }>): Record<number, Crop> {
  const boxes = items.flatMap(({ i, pose, aspect }) => {
    if (!pose) return [];
    const b = poseBox(pose, 0);
    return b.w > 0 && b.h > 0 ? [{ i, aspect, ...b }] : [];
  });
  if (!boxes.length) return {};
  const out: Record<number, Crop> = {};
  // Work in frame-heights so both directions share a unit.
  const needH = Math.max(...boxes.map((b) => b.h)) * 1.42;
  const needW = Math.max(...boxes.map((b) => b.w * b.aspect)) * 1.3;
  for (const b of boxes) {
    const shape = b.aspect >= 1 ? 1 : 0.8; // square from landscape video, 4:5 from vertical
    const h = Math.min(1, Math.max(0.5, needH, needW / shape));
    const w = Math.min(1, Math.max(h * shape, Math.min(needW, b.aspect)) / b.aspect);
    if (w > 0.9 && h > 0.9) { out[b.i] = FULL_FRAME; continue; }
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2 - 0.02; // a little headroom for the labels
    out[b.i] = {
      x: round3(Math.max(0, Math.min(1 - w, cx - w / 2))),
      y: round3(Math.max(0, Math.min(1 - h, cy - h / 2))),
      w: round3(w), h: round3(h),
    };
  }
  return out;
}
