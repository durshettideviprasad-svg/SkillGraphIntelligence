"use client";

import { AppShell } from "@/components/AppShell";
import { GlassCard } from "@/components/GlassCard";
import { LineTrendChart } from "@/components/Charts";
import { Cloud, Terminal, Shield, Database, LayoutGrid } from "lucide-react";
import { useApi } from "@/lib/use-api";
import type { AnalyticsSnapshot } from "@/types/domain";
import styles from "@/styles/analysis.module.css";

const IconMap = {
  Cloud,
  Terminal,
  Shield,
  Database,
  LayoutGrid
};

const emptyAnalytics = {
  neuralDelta: 0,
  timeToMasteryMonths: 0,
  demandPeaks: [],
  growthSeries: [],
  insight: "",
  ranking: "",
  nextRankXp: 0,
  competencies: []
};

export default function AnalyticsPage() {
  const analytics = useApi(
    "/api/analytics",
    {
      analytics: emptyAnalytics
    } as { analytics: AnalyticsSnapshot }
  );

  return (
    <AppShell activeSection="Insights" searchPlaceholder="Neural search...">
      <div className={styles.page}>
        <section className={styles.hero}>
          <div>
            <span className={styles.kicker}>THE NEURAL INTERFACE</span>
            <h1>Market Comparison</h1>
            <p>
              Evaluate acquisition velocity against engineering clusters and current demand peaks.
            </p>
          </div>
          <div className={styles.delta}>
            <span className={styles.deltaValue}>
              {analytics.data.analytics.neuralDelta >= 0 ? "+" : ""}
              {analytics.data.analytics.neuralDelta}%
            </span>
            <span className={styles.deltaLabel}>Growth</span>
          </div>
        </section>

        <section className={styles.grid}>
          <GlassCard title="Skill Acquisition Rate" className={styles.chartCard} accent="blue">
            <LineTrendChart points={analytics.data.analytics.growthSeries} />
          </GlassCard>

          <div className={styles.sideColumn}>
            <GlassCard title="Market Demand Peaks" accent="green">
              <div className={styles.peakList}>
                {analytics.data.analytics.demandPeaks.map((peak: any) => (
                  <div key={peak.name} className={styles.peakRow}>
                    <div className={styles.peakDot} style={{ background: peak.percentile > 80 ? "var(--green)" : peak.percentile > 60 ? "var(--purple)" : "var(--blue-soft)" }} />
                    <div className={styles.peakInfo}>
                      <strong>{peak.name}</strong>
                      <span>{peak.percentile}th percentile</span>
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>
        </section>

        <section className={styles.bottomGrid}>
          <GlassCard className={styles.metricCard}>
            <div className={styles.metricTitle}>Overall Performance</div>
            <div className={styles.bigValue}>
              4.2
              <span> / 5.0</span>
            </div>
            <div className={styles.metricProgressBar}>
              <div className={styles.metricProgressFill} style={{ width: "84%" }} />
            </div>
          </GlassCard>

          <GlassCard title="Synthetic AI Insight" accent="purple">
            <p className={styles.copy}>{analytics.data.analytics.insight}</p>
            <div className={styles.insightAction}>
              <span>Deep Analysis</span>
              <div className={styles.insightIcon}>✨</div>
            </div>
          </GlassCard>

          <GlassCard className={styles.rankingCard}>
            <div className={styles.rankingTitle}>Neural Ranking</div>
            <div className={styles.rankingMain}>
              <strong>{analytics.data.analytics.ranking}</strong>
              <div className={styles.rankBadge}>
                Lvl 4
              </div>
            </div>
            <div className={styles.rankMeta}>
              Next rank in {analytics.data.analytics.nextRankXp} XP
            </div>
          </GlassCard>
        </section>

        <div className={styles.sectionHeader}>
          <span>Skill Competency vs Top 10% Engineers</span>
        </div>
        <section className={styles.competencyGrid}>
          {analytics.data.analytics.competencies.map((comp) => {
            const Icon = IconMap[comp.iconName as keyof typeof IconMap] || Cloud;
            return (
              <GlassCard key={comp.name} accent={comp.accent} className={styles.compCard}>
                <div className={styles.compIcon}>
                  <Icon size={24} />
                </div>
                <strong>{comp.name}</strong>
                <span className={styles[`status_${comp.accent}`] || styles.status_blue}>{comp.status}</span>
              </GlassCard>
            );
          })}
        </section>
      </div>
    </AppShell>
  );
}
