/**
 * The public sample of a full report (/sample-analysis), drawn by the same
 * component customers get. An example written for an AI-generated dancer (the
 * frames are the Spotlight sample's), so no real dancer or score is on show.
 * The arithmetic is real: the twelve judge numbers add up to 284, and the
 * category changes add up to the 7 points it moved.
 */
import type { AnalysisData, ProgressionData } from "@/components/report/types";
import data from "./sample-routine.json";

export const SAMPLE_ROUTINE: AnalysisData = {
  id: "sample",
  routineName: data.routineName,
  dancerName: data.dancerName,
  style: data.style,
  entryType: data.entryType,
  ageGroup: data.ageGroup,
  duration: data.duration,
  totalScore: data.totalScore,
  awardLevel: "Platinum",
  judgeScores: data.judgeScores,
  timelineNotes: data.timelineNotes,
  improvementPriorities: data.improvementPriorities,
  progression: data.progression as ProgressionData,
  frames: data.frames.map((f) => ({ timestamp: f.timestamp, label: f.label, url: `/spotlight-sample/${f.file}.webp` })),
  ratio: 16 / 9,
  demo: true,
};
