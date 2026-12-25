import { describe, expect, it } from "vitest";
import { annotationPrimitives } from "./annotations";
import { DEMO_FRAMES } from "./demo";
import { computeMetrics, frameAspect, LM, type Landmark, type LandmarkName, type Pose } from "./landmarks";

/** A pose described in real pixels, then normalized to a frame of w x h like the tracker does. */
function poseFromPixels(px: Partial<Record<LandmarkName, [number, number]>>, w: number, h: number): Pose {
  const pose: Pose = Array.from({ length: 33 }, () => [0.5, 0.5, 0, 0.99] as Landmark);
  for (const [name, [x, y]] of Object.entries(px) as Array<[LandmarkName, [number, number]]>) {
    pose[LM[name]] = [x / w, y / h, 0, 0.99];
  }
  return pose;
}

// Standing on the left leg, right leg lifted to exactly 45° from straight down,
// torso leaning exactly 10°, shoulders level, facing the camera.
const lean = (10 * Math.PI) / 180;
const S = Math.tan(lean) * 150;
const figure: Partial<Record<LandmarkName, [number, number]>> = {
  left_hip: [320, 400], right_hip: [280, 400],
  left_knee: [320, 480], left_ankle: [320, 560], left_foot_index: [330, 575],
  right_knee: [280 - 80, 480], right_ankle: [280 - 160, 560], right_foot_index: [110, 570],
  left_shoulder: [340 + S, 250], right_shoulder: [260 + S, 250],
  left_elbow: [340 + S, 310], left_wrist: [340 + S, 370],
  right_elbow: [260 + S, 310], right_wrist: [260 + S, 370],
  left_ear: [310 + S, 210], right_ear: [290 + S, 210], nose: [300 + S, 215],
};

describe("Spotlight angles do not depend on the shape of the video", () => {
  const shapes: Array<[string, number, number]> = [
    ["vertical phone 9:16", 720, 1280],
    ["landscape 16:9", 1280, 720],
    ["square", 900, 900],
  ];
  for (const [name, w, h] of shapes) {
    it(name, () => {
      const m = computeMetrics(poseFromPixels(figure, w, h), frameAspect(w, h));
      expect(m.legElevation.right).toBeCloseTo(45, 0);
      expect(m.legElevation.left).toBeCloseTo(0, 0);
      expect(m.torsoLean).toBeCloseTo(10, 0);
      expect(m.jointAngles.left_knee).toBeCloseTo(180, 0);
      expect(m.support).toBe("both");
    });
  }

  it("level shoulders read 0, not 180, on a dancer facing the camera", () => {
    const m = computeMetrics(poseFromPixels(figure, 720, 1280), frameAspect(720, 1280));
    expect(Math.abs(m.shoulderTilt)).toBeLessThan(0.5);
    const label = annotationPrimitives(poseFromPixels(figure, 720, 1280), { type: "level", pair: "shoulders", status: "good" }, 720 / 1280)
      .find((p) => p.kind === "label");
    expect(label && "text" in label ? label.text : "").toBe("shoulders 0° level");
  });

  it("the number printed on the frame is the number in the measured table", () => {
    const pose = poseFromPixels(figure, 720, 1280);
    const m = computeMetrics(pose, 720 / 1280);
    const text = annotationPrimitives(pose, { type: "extend", chain: "right_leg", status: "good" }, 720 / 1280)
      .flatMap((p) => (p.kind === "label" ? [p.text] : []))[0];
    expect(text).toContain(`${Math.round(m.legElevation.right)}° lift`);
  });

  it("falls back to square when a frame was saved without a size", () => {
    expect(frameAspect(0, 0)).toBe(1);
    expect(frameAspect(null, 720)).toBe(1);
  });
});

describe("homepage demo copy", () => {
  // Every degree quoted in the copy must be one the pose really measures.
  for (const d of DEMO_FRAMES) {
    it(`${d.key}: each quoted angle is a real measurement`, () => {
      const m = computeMetrics(d.pose, frameAspect(d.w, d.h));
      const measured = [
        ...Object.values(m.jointAngles), m.legElevation.left, m.legElevation.right, m.armElevation.left,
        m.armElevation.right, m.splitAngle, Math.abs(m.torsoLean), Math.abs(m.shoulderTilt), Math.abs(m.hipTilt),
      ].map(Math.round);
      const copy = [d.analysis, ...d.annotations.map((a) => ("label" in a && a.label) || "")].join(" ");
      const quoted = [...copy.matchAll(/(\d+)°/g)].map((x) => Number(x[1]));
      expect(quoted.length).toBeGreaterThan(0);
      for (const q of quoted) expect(measured).toContain(q);
    });
  }
});
