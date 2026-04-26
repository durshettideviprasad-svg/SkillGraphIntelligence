"use client";

import Link from "next/link";
import { ArrowRight, FileUp, Gauge, Network } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { GlassCard } from "@/components/GlassCard";
import { LineTrendChart } from "@/components/Charts";
import { TaskChecklist } from "@/components/tasks/TaskChecklist";
import { TaskDetailPanel } from "@/features/tasks/components/TaskDetailPanel";
import { useApi } from "@/lib/use-api";
import { useState, useCallback } from "react";
import type {
  CareerPathScenario,
  DashboardMetric,
  PriorityGap,
  Recommendation,
  ResumeExtraction,
  SystemHealth,
  SkillGapCategory,
  TaskCompletionResult,
  AnalyticsSeriesPoint
} from "@/types/domain";
import styles from "@/styles/dashboard.module.css";

const emptyHealth: SystemHealth = {
  ok: false,
  name: "",
  address: "",
  neuralEngine: 0,
  graphDensity: 0,
  neo4jLatencyMs: 0,
  vectorStore: "",
  totalNodes: 0
};

const emptyGap = {
  targetRole: "",
  readiness: 0,
  estimatedWeeks: 0,
  missingSkills: 0,
  categories: [] as SkillGapCategory[],
  priorityGaps: [] as PriorityGap[],
  strengths: [] as string[],
  marketValueIncrease: 0,
  percentile: 0,
  bridgeNarrative: ""
};

const emptyAnalytics = {
  neuralDelta: 0,
  timeToMasteryMonths: 0,
  demandPeaks: [] as Array<{ name: string; percentile: number; accent: "green" | "purple" | "blue" }>,
  growthSeries: [] as AnalyticsSeriesPoint[],
  insight: "",
  ranking: "",
  nextRankXp: 0,
  competencies: [] as Array<{ name: string; status: string; accent: "green" | "red" | "blue" | "purple"; iconName: string }>
};

const emptyCareer: CareerPathScenario = {
  currentRole: "",
  targetRole: "",
  simulationInsight: "",
  activeBranch: "",
  steps: [],
  criticalGaps: []
};

export default function DashboardPage() {
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const dashboard = useApi<{
    profile: {
      id: string;
      name: string;
      role: string;
      tagline: string;
      xp: number;
      rank: string;
      trackedSkills: number;
      certifications: number;
      activeCareerPaths: number;
    };
    metrics: DashboardMetric[];
    health: SystemHealth;
  }>("/api/dashboard", {
    profile: {
      id: "",
      name: "User",
      role: "Operator",
      tagline: "Neural intelligence operator",
      xp: 0,
      rank: "",
      trackedSkills: 0,
      certifications: 0,
      activeCareerPaths: 0
    },
    metrics: [],
    health: emptyHealth
  });

  const recommendations = useApi<{
    gapAnalysis: typeof emptyGap;
    recommendations: Recommendation[];
  }>("/api/recommendations", {
    gapAnalysis: emptyGap,
    recommendations: []
  });

  const analytics = useApi("/api/analytics", { analytics: emptyAnalytics });
  const career = useApi("/api/career-path", { scenario: emptyCareer });
  const latestResume = useApi<{ extraction: ResumeExtraction | null }>("/api/resume", { extraction: null });

  // Focus tasks on the highest-priority skill gap
  const tasksUrl = "/api/tasks?all=true";
  const tasks = useApi<Array<{
    id: string;
    title: string;
    description: string;
    status: "active" | "locked" | "completed" | "in_progress" | "recommended";
    xpReward: number;
    duration?: number;
    priority?: "high" | "medium" | "low";
    skillName?: string;
  }>>(tasksUrl, [], true);

  const handleTaskComplete = useCallback(async (taskId: string) => {
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, status: "completed" })
      });
      if (res.ok) {
        const result: TaskCompletionResult = await res.json();
        await tasks.refresh();
        await dashboard.refresh();

        // Close panel on completion
        setSelectedTaskId(null);
      }
    } catch (err) {
      console.error("Failed to complete task:", err);
    }
  }, [dashboard, tasks]);

  const handleTaskStart = useCallback(async (taskId: string) => {
    try {
      await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, status: "in_progress" })
      });
      await tasks.refresh();
    } catch (err) {
      console.error("Failed to start task:", err);
    }
  }, [tasks]);

  const heroName = dashboard.data.profile.name.split(" ")[0];
  const statusLabel = dashboard.data.health?.ok
    ? `System Status: ${dashboard.data.health.neuralEngine >= 90 ? "Optimal" : "Stable"}`
    : "System Status: Limited Mode";

  const starterTasks = [
    {
      id: "t1",
      title: "Map Your First Verified Skill",
      description: "Open resume parsing and commit a real skill signal into the graph.",
      status: "active" as const,
      xpReward: 100
    },
    {
      id: "t2",
      title: "Choose A Target Role",
      description: "Set a target role so the mentor and gap engine can personalize your path.",
      status: "locked" as const,
      xpReward: 150
    }
  ];

  const hasLiveTasks = tasks.data.length > 0;
  const activeTasks = hasLiveTasks ? tasks.data : starterTasks;
  const recommendedTaskId = activeTasks.find(t => t.status === "recommended")?.id ??
    activeTasks.find(t => t.status === "active")?.id;
  const highlightedSkills = latestResume.data.extraction?.skills.filter(skill => skill.selected).slice(0, 4) ?? [];

  return (
    <AppShell activeSection="Growth" searchPlaceholder="Search skills, paths, or insights...">
      <div className={styles.page}>
        <section className={styles.hero}>
          <div>
            <span className={styles.kicker}>SkillGraph AI</span>
            <h1>
              Welcome Back, <span>{heroName}</span>
            </h1>
            <p>
              Your neural skill profile has evolved. We&apos;ve detected graph-driven growth
              opportunities across your current trajectory.
            </p>
            <div className={styles.heroMeta}>
              <span>{(dashboard.data.health?.totalNodes ?? 0).toLocaleString()} graph nodes online</span>
              <span>{dashboard.data.health?.neo4jLatencyMs ?? 0}ms Neo4j latency</span>
              <span>{career.data.scenario.targetRole || "Target role pending"}</span>
              <span>{dashboard.data.health?.ok ? "Live graph sync active" : "Guided onboarding mode"}</span>
            </div>
          </div>
          <div className={`${styles.status} ${dashboard.data.health?.ok ? "" : styles.statusOffline}`}>
            {statusLabel}
          </div>
        </section>

        <section className={styles.metricGrid}>
          {dashboard.data.metrics.map((metric: DashboardMetric) => (
            <GlassCard key={metric.label} accent={metric.accent ?? "blue"} className={styles.metricCard}>
              <span className={styles.metricLabel}>{metric.label}</span>
              <strong className={styles.metricValue}>{metric.value}</strong>
              {metric.trend ? <span className={styles.metricTrend}>{metric.trend}</span> : null}
            </GlassCard>
          ))}
        </section>

        <section className={styles.mainGrid}>
          <div className={styles.primaryColumn}>
            <GlassCard eyebrow="Quick Actions" title="Move Through The Graph" className={styles.actionsCard}>
              <div className={styles.actionGrid}>
                <Link href="/resume-parse" className={styles.actionTile}>
                  <FileUp size={22} />
                  <span>Upload Resume</span>
                </Link>
                <Link href="/knowledge-graph" className={styles.actionTile}>
                  <Network size={22} />
                  <span>View Skill Graph</span>
                </Link>
                <Link href="/skill-gap" className={styles.actionTile}>
                  <Gauge size={22} />
                  <span>Analyze Skill Gap</span>
                </Link>
              </div>
            </GlassCard>

            <GlassCard eyebrow="AI Recommendations" title="Live Opportunity Layer" accent="green">
              <div className={styles.recommendationList}>
                {recommendations.data.recommendations.slice(0, 2).map((rec: Recommendation) => (
                  <article key={rec.skillId} className={styles.recommendationCard}>
                    <div className={styles.recommendationHeader}>
                      <strong>{rec.skillName}</strong>
                      <span>{rec.matchScore}% match</span>
                    </div>
                    <p>{rec.reason}</p>
                    <div className={styles.recommendationBar}>
                      <span style={{ width: `${rec.matchScore}%` }} />
                    </div>
                  </article>
                ))}
              </div>
            </GlassCard>

            {latestResume.data.extraction ? (
              <GlassCard eyebrow="Resume Intelligence" title="Latest Extraction" accent="blue">
                <div className={styles.extractionSummary}>
                  <p>{latestResume.data.extraction.summary}</p>
                  <div className={styles.extractionMeta}>
                    <span>{latestResume.data.extraction.totalNodesExtracted} nodes extracted</span>
                    <span>{latestResume.data.extraction.taxonomyMatchCount} taxonomy matches</span>
                    <span>{latestResume.data.extraction.latencyMs}ms parsing latency</span>
                    {highlightedSkills.map((skill) => (
                      <span key={skill.id}>{skill.name}</span>
                    ))}
                  </div>
                </div>
              </GlassCard>
            ) : null}

            <GlassCard
              eyebrow="Execution Engine"
              title={hasLiveTasks ? "Active Learning Stream" : "Starter Runway"}
              accent="purple"
            >
              {!hasLiveTasks ? (
                <p className={styles.supportingCopy}>
                  No live tasks are unlocked yet. These guided missions help new users create
                  their first graph-backed learning loop without pretending they already have one.
                </p>
              ) : null}
              <TaskChecklist
                tasks={activeTasks}
                onComplete={handleTaskComplete}
                onStart={handleTaskStart}
                onSelect={setSelectedTaskId}
                recommendedTaskId={recommendedTaskId}
              />
            </GlassCard>
          </div>

          <GlassCard eyebrow="Neural Growth" title="Trajectory Signal" className={styles.chartCard}>
            <div className={styles.chartWrap}>
              <LineTrendChart points={analytics.data.analytics.growthSeries} />
            </div>
            <div className={styles.activityFeed}>
              <div>
                <strong>{dashboard.data.health?.ok ? "Graph Connected" : "Graph Pending"}</strong>
                <span>
                  {dashboard.data.health?.ok
                    ? `${dashboard.data.health.totalNodes.toLocaleString()} nodes are available to power recommendations and mentor reasoning.`
                    : "Connect and seed Neo4j to activate graph-grounded recommendations, mentor guidance, and pathway simulation."}
                </span>
              </div>
              <div>
                <strong>Skill Validated</strong>
                <span>
                  {recommendations.data.gapAnalysis.strengths[0] ?? "Python"} remains a verified strength.
                </span>
              </div>
            </div>
          </GlassCard>
        </section>

        <GlassCard accent="blue" className={styles.banner}>
          <div className={styles.bannerCopy}>
            <span className={styles.kicker}>Neural Hub Premium</span>
            <h2>Unlock deeper talent-market intelligence.</h2>
            <p>
              Connect your profile to the hiring graph and see where your verified skill density
              ranks across AI, graph, and systems roles.
            </p>
          </div>
          <Link href="/analytics" className={styles.bannerButton}>
            Open Insights <ArrowRight size={18} />
          </Link>
        </GlassCard>
      </div>

      {/* TaskDetailPanel — slide-in on task select */}
      <TaskDetailPanel
        taskId={selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
        onComplete={handleTaskComplete}
        onStart={handleTaskStart}
      />
    </AppShell>
  );
}
