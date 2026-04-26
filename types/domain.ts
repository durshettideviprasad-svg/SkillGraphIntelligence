// ─── Node Types ─────────────────────────────────────────────────────────────

export type NodeKind =
  | "user"
  | "skill"
  | "subSkill"
  | "task"
  | "learningPath"
  | "jobRole"
  | "project"
  | "experience"
  | "stagedSkill"
  | "insight";

export type EdgeKind =
  | "HAS_SKILL"
  | "HAS_PATH"
  | "HAS_SUBSKILL"
  | "HAS_TASK"
  | "DEPENDS_ON"
  | "COMPLETED"
  | "UNLOCKED"
  | "IN_PROGRESS"
  | "RELATED_TO"
  | "REQUIRES"
  | "INTERESTED_IN"
  | "WORKED_ON"
  | "USED_SKILL"
  | "INFORMS"
  | "TARGETS"
  | "LAST_CONTEXT";

// ─── Task States & Priority ─────────────────────────────────────────────────

export type TaskState = "locked" | "active" | "in_progress" | "completed" | "recommended";
export type TaskPriority = "high" | "medium" | "low";

// ─── Graph Node/Edge ────────────────────────────────────────────────────────

export interface GraphNode {
  id: string;
  kind: NodeKind;
  label: string;
  subtitle?: string;
  description?: string;
  score?: number;
  level?: number;
  demandScore?: number;
  confidence?: number;
  status?: "known" | "missing" | "target" | "recommended" | "staged" | "completed" | "locked" | "active" | "in_progress";
  group?: string;
  skillLevel?: string;
  priority?: TaskPriority;
  metadata?: Record<string, string | number | boolean | null>;
  x?: number;
  y?: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  kind: EdgeKind;
  weight?: number;
  confidence?: number;
}

export interface GraphPayload {
  nodes: GraphNode[];
  edges: GraphEdge[];
  focusNodeId?: string;
  totals: {
    connectedSkills: number;
    graphDensity: number;
    missingSkills: number;
  };
}

// ─── SubSkill & Task Detail ─────────────────────────────────────────────────

export interface SubSkillNode {
  id: string;
  name: string;
  slug: string;
  description?: string;
  taskCount: number;
  completedTaskCount: number;
  parentSkillId: string;
}

export interface TaskDetail {
  id: string;
  title: string;
  description: string;
  status: TaskState;
  xpReward: number;
  duration: number; // minutes
  priority: TaskPriority;
  dependencies: Array<{ id: string; title: string; isCompleted: boolean }>;
  unlocksTaskIds: string[];
  skillName: string;
  subSkillName?: string;
  completedAt?: number;
  startedAt?: number;
}

export interface LearningPathNode {
  id: string;
  name: string;
  description?: string;
  skillId: string;
  totalTasks: number;
  completedTasks: number;
  progressPercent: number;
}

// ─── User Progress ──────────────────────────────────────────────────────────

export interface UserProgress {
  completedTaskIds: string[];
  unlockedTaskIds: string[];
  inProgressTaskIds: string[];
  xp: number;
  streak: number;
  explorationStreak: number;
  tasksCompletedToday: number;
  totalCompletedTasks: number;
  totalTasks: number;
  skillCompletionPercent: number;
  executionVelocity: number; // tasks/day over last 7 days
}

// ─── Streak ─────────────────────────────────────────────────────────────────

export interface StreakData {
  currentStreak: number;
  longestStreak: number;
  lastActivityAt: number | null; // UTC timestamp
  tasksCompletedToday: number;
  streakFreezes: number;
  timezone: string;
  isActiveToday: boolean;
}

// ─── Task Completion Result ─────────────────────────────────────────────────

export interface TaskCompletionResult {
  success: boolean;
  totalXp: number;
  streak: number;
  dailyCount: number;
  unlockedTaskIds: string[];
  xpEarned: number;
}

// ─── Skill Gap Analysis ─────────────────────────────────────────────────────

export interface SkillGapCategory {
  name: string;
  current: number;
  target: number;
}

export interface PriorityGap {
  skillId: string;
  skillName: string;
  gapPercent: number;
  urgency: "critical" | "high" | "medium";
  rationale: string;
}

export interface SkillGapResult {
  targetRole: string;
  readiness: number;
  estimatedWeeks: number;
  missingSkills: number;
  categories: SkillGapCategory[];
  priorityGaps: PriorityGap[];
  strengths: string[];
  marketValueIncrease: number;
  percentile: number;
  bridgeNarrative: string;
}

// ─── Recommendations ────────────────────────────────────────────────────────

export interface Recommendation {
  skillId: string;
  skillName: string;
  reason: string;
  matchScore: number;
  demandScore: number;
  estimatedLift: number;
  path: string[];
}

// ─── Career Path ────────────────────────────────────────────────────────────

export interface CareerPathStep {
  roleId: string;
  roleName: string;
  matchProbability: number;
  salaryGrowth: number;
  missingSkills: string[];
  timelineWeeks: number;
}

export interface CareerPathScenario {
  currentRole: string;
  targetRole: string;
  simulationInsight: string;
  activeBranch: string;
  steps: CareerPathStep[];
  criticalGaps: string[];
}

// ─── Resume ─────────────────────────────────────────────────────────────────

export interface ResumeSkillCandidate {
  id: string;
  skillId?: string;
  name: string;
  confidence: number;
  sourceSection: string;
  normalizedName: string;
  selected: boolean;
}

export interface ResumeProject {
  id: string;
  title: string;
  summary: string;
  skills: string[];
}

export interface ResumeExperience {
  id: string;
  title: string;
  company?: string;
  summary: string;
  skills: string[];
}

export interface ResumeExtraction {
  uploadId: string;
  fileName: string;
  extractedText: string;
  skills: ResumeSkillCandidate[];
  projects: ResumeProject[];
  experience: ResumeExperience[];
  summary: string;
  totalNodesExtracted: number;
  taxonomyMatchCount: number;
  latencyMs: number;
}

// ─── Dashboard ──────────────────────────────────────────────────────────────

export interface DashboardMetric {
  label: string;
  value: string;
  trend?: string;
  accent?: "blue" | "green" | "purple";
}

export interface AnalyticsSeriesPoint {
  label: string;
  personalGrowth: number;
  marketGrowth: number;
}

export interface AnalyticsSnapshot {
  neuralDelta: number;
  timeToMasteryMonths: number;
  demandPeaks: Array<{
    name: string;
    percentile: number;
    accent: "green" | "purple" | "blue";
  }>;
  growthSeries: AnalyticsSeriesPoint[];
  insight: string;
  ranking: string;
  nextRankXp: number;
  competencies: Array<{
    name: string;
    status: string;
    accent: "green" | "red" | "blue" | "purple";
    iconName: string;
  }>;
}

// ─── System ─────────────────────────────────────────────────────────────────

export interface SystemHealth {
  ok: boolean;
  name: string;
  address: string;
  neuralEngine: number;
  graphDensity: number;
  neo4jLatencyMs: number;
  vectorStore: string;
  totalNodes: number;
}

// ─── AI Mentor ──────────────────────────────────────────────────────────────

export interface MentorMessage {
  id: string;
  role: "assistant" | "user";
  content: string;
  timestamp: string;
}

export interface MentorResponse {
  messages: MentorMessage[];
  highlightedSkills: string[];
  bridgeGap?: string;
  nextStep?: string;
  proactiveTip?: string;
  confidenceScore?: number;
  readiness?: number;
  targetRole?: string;
  semanticMatch?: string;
  provider?: "gemini" | "openai" | "fallback";
  model?: string;
  generatedFromGraph?: boolean;
  suggestedActions?: string[];
  taskRecommendation?: {
    id: string;
    reason: string;
  };
}

// ─── User Profile ───────────────────────────────────────────────────────────

export interface UserProfile {
  id: string;
  name: string;
  role: string;
  tagline: string;
  email?: string;
  timezone?: string;
  xp: number;
  rank: string;
  trackedSkills: number;
  certifications: number;
  activeCareerPaths: number;
  explorationStreak: number;
}

export interface AppSettings {
  physicsEngineEnabled: boolean;
  glowIntensity: number;
  pathOpacity: number;
  defaultZoom: "macro" | "focused" | "micro";
  voiceSignature: string;
  proactiveAdvice: "low" | "medium" | "high";
  personalitySpectrum: number;
  emailNotifications?: boolean;
  pushNotifications?: boolean;
  weeklyDigest?: boolean;
  targetRole?: string;
  geminiApiKey?: string;
  hasGeminiApiKey?: boolean;
}

// ─── Personalization ────────────────────────────────────────────────────────

export interface PersonalizationEvent {
  nodeId: string;
  action: "view" | "click" | "expand" | "hover";
  timestamp: number;
  durationMs?: number;
}

export interface PersonalizationProfile {
  topViewedSkills: Array<{ skillId: string; skillName: string; score: number }>;
  interactionCount: number;
  preferredCategories: string[];
  lastActive: number;
}

// ─── Node Visual Config ─────────────────────────────────────────────────────

export interface NodeVisualConfig {
  fillOpacity: number;
  strokeColor: string;
  glowFilter: boolean;
  animationClass: string;
  radius: number;
}
