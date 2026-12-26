/**
 * The two public samples of a full report (/sample-analysis and
 * /sample-analysis/cheer), drawn by the same component customers get. Both are
 * examples written for an AI-generated figure (the frames are the Spotlight
 * sample's), so no real performer or score is on show. The arithmetic is real:
 * the twelve judge numbers add up to the score.
 */
import type { AnalysisData, ProgressionData } from "@/components/report/types";
import cheer from "./sample-cheer.json";
import dance from "./sample-routine.json";

type Written = Pick<AnalysisData, "routineName" | "dancerName" | "style" | "entryType" | "ageGroup" | "duration" | "totalScore" | "judgeScores" | "timelineNotes" | "improvementPriorities">;
const written = (d: Written): Omit<AnalysisData, "id" | "demo"> => ({
  routineName: d.routineName,
  dancerName: d.dancerName,
  style: d.style,
  entryType: d.entryType,
  ageGroup: d.ageGroup,
  duration: d.duration,
  totalScore: d.totalScore,
  awardLevel: "Platinum",
  judgeScores: d.judgeScores,
  timelineNotes: d.timelineNotes,
  improvementPriorities: d.improvementPriorities,
  ratio: 16 / 9,
});

export const SAMPLE_ROUTINE: AnalysisData = {
  ...written(dance as Written),
  id: "sample",
  progression: dance.progression as ProgressionData,
  frames: dance.frames.map((f) => ({ timestamp: f.timestamp, label: f.label, url: `/spotlight-sample/${f.file}.webp` })),
  demo: "dance",
};

export const SAMPLE_CHEER: AnalysisData = {
  ...written(cheer as Written),
  id: "sample-cheer",
  frames: cheer.frames,
  ratio: 1200 / 670,
  demo: "cheer",
};
