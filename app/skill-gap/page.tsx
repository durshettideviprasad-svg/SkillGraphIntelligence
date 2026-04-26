"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sparkles, TrendingUp, Users, DollarSign, Target, CheckCircle, ArrowRight, ShieldCheck, TimerReset } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { GlassCard } from "@/components/GlassCard";
import { RadarChart } from "@/components/Charts";
import { useApi } from "@/lib/use-api";
import type { Recommendation, SkillGapResult } from "@/types/domain";
import styles from "@/styles/analysis.module.css";

const emptyGap = {
  targetRole: "",
  readiness: 0,
  estimatedWeeks: 0,
  missingSkills: 0,
  categories: [],
  priorityGaps: [],
  strengths: [],
  marketValueIncrease: 0,
  percentile: 0,
  bridgeNarrative: ""
};

export default function SkillGapPage() {
  const router = useRouter();
  const insights = useApi(
    "/api/recommendations",
    {
      gapAnalysis: emptyGap,
      recommendations: []
    } as {
      gapAnalysis: SkillGapResult;
      recommendations: Recommendation[];
    }
  );

  const gap = insights.data.gapAnalysis;
  
  const getCompatibilityLevel = (readiness: number) => {
    if (readiness >= 80) return { level: "Excellent", color: "#10b981" };
    if (readiness >= 60) return { level: "Good", color: "#3b82f6" };
    if (readiness >= 40) return { level: "Moderate", color: "#f59e0b" };
    return { level: "Low", color: "#ef4444" };
  };

  const compat = getCompatibilityLevel(gap.readiness);
  const avgCurrent = gap.categories.length
    ? Math.round(gap.categories.reduce((sum, category) => sum + category.current, 0) / gap.categories.length)
    : 0;
  const avgTarget = gap.categories.length
    ? Math.round(gap.categories.reduce((sum, category) => sum + category.target, 0) / gap.categories.length)
    : 0;

  const navigateToSkillPath = (skillId?: string, roleId?: string) => {
    if (roleId) {
      router.push(`/career-path?role=${roleId}`);
    } else if (skillId) {
      router.push(`/career-path?skill=${skillId}`);
    } else {
      router.push("/career-path");
    }
  };

  return (
    <AppShell activeSection="Gap" searchPlaceholder="Search skills or job roles...">
      <div className={styles.page}>
        <section className={styles.hero}>
          <div>
            <span className={styles.kicker}>SKILL GAP ANALYSIS</span>
            <h1>Identify and close your skill gaps</h1>
            <p>
              Analyze how your current skills match role requirements, see market demand,
              and get personalized recommendations to bridge the gap.
            </p>
          </div>
          <div className={styles.readinessBadge} style={{ borderColor: compat.color }}>
            <strong style={{ color: compat.color }}>{gap.readiness}%</strong>
            <span>{compat.level} Match</span>
          </div>
        </section>

        <section className={styles.grid}>
          <GlassCard title="Skill Distribution" className={styles.chartCard} accent="blue">
            <RadarChart categories={gap.categories} />
            <div className={styles.metricFooter}>
              <div>
                <span>Deficit</span>
                <strong>{gap.missingSkills}</strong>
              </div>
              <div>
                <span>Current Avg</span>
                <strong>{avgCurrent}%</strong>
              </div>
              <div>
                <span>Upskill</span>
                <strong>{gap.estimatedWeeks} wk</strong>
              </div>
              <div>
                <span>Target Avg</span>
                <strong>{avgTarget}%</strong>
              </div>
            </div>
          </GlassCard>

          <div className={styles.sideColumn}>
            <GlassCard title="Market Standing" accent="purple">
              <div className={styles.statStack}>
                <div className={styles.statRow}>
                  <Users size={20} className={styles.statIconPurple} />
                  <div>
                    <div className={styles.statLabel}>Market Percentile</div>
                    <div className={styles.statValue}>{gap.percentile}th</div>
                  </div>
                </div>
                <div className={styles.statRow}>
                  <DollarSign size={20} className={styles.statIconGreen} />
                  <div>
                    <div className={styles.statLabel}>Value Increase</div>
                    <div className={styles.statValue}>+${gap.marketValueIncrease}k</div>
                  </div>
                </div>
                <div className={styles.statRow}>
                  <Target size={20} className={styles.statIconAmber} />
                  <div>
                    <div className={styles.statLabel}>Target Role</div>
                    <div className={styles.statValueCompact}>{gap.targetRole || "Not set"}</div>
                  </div>
                </div>
                <div className={styles.statRow}>
                  <ShieldCheck size={20} className={styles.statIconBlue} />
                  <div>
                    <div className={styles.statLabel}>Readiness Grade</div>
                    <div className={styles.statValueCompact}>{compat.level}</div>
                  </div>
                </div>
              </div>
            </GlassCard>

            <GlassCard title="Priority Gaps" accent="red">
              <div className={styles.gapList}>
                {gap.priorityGaps.map((gapItem) => (
                  <div 
                    key={gapItem.skillId} 
                    className={styles.gapRow}
                    onClick={() => navigateToSkillPath(gapItem.skillId)}
                  >
                    <div className={styles.gapInfo}>
                      <div className={styles.gapTitleRow}>
                        <strong>{gapItem.skillName}</strong>
                        <span className={styles.urgencyBadge} data-urgency={gapItem.urgency}>
                          {gapItem.urgency}
                        </span>
                      </div>
                      <div className={styles.gapRationale}>{gapItem.rationale}</div>
                    </div>
                    <div className={styles.gapDelta}>+{gapItem.gapPercent}%</div>
                  </div>
                ))}
              </div>
              <button 
                className={styles.primaryButton}
                onClick={() => navigateToSkillPath()}
              >
                <Sparkles size={16} />
                Generate Learning Path <ArrowRight size={16} />
              </button>
            </GlassCard>
          </div>
        </section>

        <section className={styles.bottomGridFull}>
          <GlassCard title="Bridge Strategy" accent="purple">
            <p className={styles.copy}>{gap.bridgeNarrative}</p>
            <div className={styles.bridgeMeta}>
              <span><TrendingUp size={14} /> Focus on the biggest role unlocks first</span>
              <span><TimerReset size={14} /> {gap.estimatedWeeks} weeks to close the current gap band</span>
            </div>
          </GlassCard>

          <GlassCard title="Your Strengths" accent="green">
            <div className={styles.tagList}>
              {gap.strengths.map((s: string) => (
                <span key={s} className={styles.strengthTag}>
                  <CheckCircle size={12} /> {s}
                </span>
              ))}
            </div>
          </GlassCard>
        </section>

        {insights.data.recommendations?.length > 0 && (
          <section className={styles.bottomGridFull}>
            <GlassCard title="Recommended Skills to Learn" accent="blue">
              <div className={styles.recommendationGrid}>
                {insights.data.recommendations.slice(0, 6).map((rec: Recommendation) => (
                  <div 
                    key={rec.skillId} 
                    onClick={() => navigateToSkillPath(rec.skillId)}
                    className={styles.recommendationCard}
                  >
                    <div className={styles.recommendationHeader}>
                      <h4>{rec.skillName}</h4>
                      <span className={styles.demandBadge} data-hot={rec.demandScore > 70}>
                        {rec.demandScore}/100 demand
                      </span>
                    </div>
                    <p className={styles.recommendationCopy}>{rec.reason}</p>
                    <div className={styles.recommendationFooter}>
                      <div className={styles.recommendationMeta}>
                        <span>Match: {Math.round(rec.matchScore * 100)}%</span>
                        <span>Est. lift: +{rec.estimatedLift}%</span>
                      </div>
                      <span className={styles.recommendationLink}>
                        View Path <ArrowRight size={12} />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>
          </section>
        )}
      </div>
    </AppShell>
  );
}
