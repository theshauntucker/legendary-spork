import type { Milestone } from "@/components/MilestoneCelebration";
import type { UserRole } from "@/lib/user-role";

export interface JudgeScore {
  category: string;
  max: number;
  judges: number[];
  avg: number;
  feedback: string;
  styleNotes?: string;
  /** Locked sample: placeholder letters shown blurred in place of the feedback. */
  feedbackMasked?: string;
  locked?: boolean;
}

export interface TimelineNote {
  time: string;
  note: string;
  type: string;
  /** The spot on the frame the judge circled, percent from left / top. */
  focus?: { x: number; y: number; label?: string };
  locked?: boolean;
}

export interface ImprovementItem {
  priority: number;
  item: string;
  impact: string;
  timeToFix: string;
  trainingTip?: string;
  locked?: boolean;
}

export interface AnalysisFrame {
  timestamp: number;
  label: string;
  url: string;
}

export interface CategoryDelta {
  category: string;
  current: number;
  previous: number;
  delta: number;
  direction: "up" | "down" | "flat";
}

export interface ProgressionData {
  isTracked: boolean;
  submissionNumber: number;
  baselineScore: number;
  baselineAwardLevel: string;
  baselineDate: string;
  baselineIsSameRoutine: boolean;
  currentScore: number;
  totalDelta: number;
  direction: "up" | "down" | "flat";
  categoryDeltas: CategoryDelta[];
  awardLevelChanged: boolean;
  isPersonalBest: boolean;
  bestScore: number;
  firstScore: number;
  pointsGainedAllTime: number;
  seasonAverage: number;
  resolvedPriorities: string[];
  carriedPriorities: string[];
  scoreHistory: Array<{ n: number; score: number; date: string; routineName: string; awardLevel: string }>;
  seasonReport?: {
    headline?: string;
    whatImproved?: string[];
    whatSlipped?: string[];
    prioritiesLanded?: string[];
    nextFocus?: string;
    coachNote?: string;
  } | null;
}

export interface SampleSummaryProps {
  noteCount: number;
  lockedNoteCount: number;
  fixCount: number;
  highImpactFixes: number;
}

export interface AnalysisData {
  id: string;
  routineName: string;
  dancerName: string;
  ageGroup: string;
  style: string;
  entryType: string;
  duration: string;
  totalScore: number;
  awardLevel: string;
  judgeScores: JudgeScore[];
  timelineNotes: TimelineNote[];
  improvementPriorities: ImprovementItem[];
  /** True when this account has never answered the one-time review prompt. */
  showReviewPrompt?: boolean;
  /** Celebrations this report qualifies for, highest value first. */
  milestones?: Milestone[];
  analysisMethod?: "ai" | "simulated";
  frames?: AnalysisFrame[];
  /** Width over height of the video, so upright and wide videos are laid out differently. */
  ratio?: number;
  progression?: ProgressionData | null;
  practicePlanStatus?: string;
  isSeasonMember?: boolean;
  /** Free sample report that has not been unlocked yet. */
  locked?: boolean;
  sample?: SampleSummaryProps | null;
  creditsRemaining?: number;
  /** The first report on this account opens at the first-report price. Off unless INTRO_OFFER=1. */
  firstPrice?: boolean;
  justUnlocked?: boolean;
  framesExpireAt?: string | null;
  /** What they said they most wanted to know, while it was being scored. */
  asked?: { label: string; answer: string } | null;
  role?: UserRole | null;
  /** Signed links: the public score page, and the page a parent pays on. */
  links?: { score: string | null; card: string | null; parent: string | null };
  /** The competition they typed on the upload form, if any. */
  competition?: string | null;
  /** Running inside the iPhone app. */
  inIosApp?: boolean;
  /** One of the two public samples: the whole report, nothing to share, save or delete. */
  demo?: "dance" | "cheer";
}
