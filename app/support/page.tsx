"use client";

import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { GlassCard } from "@/components/GlassCard";
import { useApi } from "@/lib/use-api";
import styles from "@/styles/support.module.css";

interface KnowledgeEntry {
  id: string;
  title: string;
  description: string;
}

interface Diagnostics {
  neo4jStatus: string;
  neo4jLatencyMs: number;
  neuralEngine: number;
  graphDensity: number;
  vectorStore: string;
  totalNodes: number;
  skillCategories: Array<{ name: string; count: number }>;
  totalRoles: number;
}

const emptyData = {
  knowledgeBase: [] as KnowledgeEntry[],
  diagnostics: {
    neo4jStatus: "Checking...",
    neo4jLatencyMs: 0,
    neuralEngine: 0,
    graphDensity: 0,
    vectorStore: "Unknown",
    totalNodes: 0,
    skillCategories: [],
    totalRoles: 0
  } as Diagnostics
};

export default function SupportPage() {
  const support = useApi("/api/support", emptyData);
  const d = support.data.diagnostics;

  return (
    <AppShell activeSection="Growth" searchPlaceholder="Query neural docs...">
      <div className={styles.page}>
        <section className={styles.hero}>
          <div>
            <span className={styles.kicker}>Support &amp; Neural Documentation</span>
            <h1>Operational knowledge for the local graph stack.</h1>
            <p>
              {d.totalNodes > 0
                ? `Your graph contains ${d.totalNodes} live nodes across ${d.skillCategories.length} categories and ${d.totalRoles} tracked roles.`
                : "Keep the Neo4j node healthy, understand how the graph works, and jump straight into mentor-backed help when you need it."}
            </p>
          </div>
          <div className={styles.badge}>
            {d.neo4jStatus === "Connected" ? `Neural core active — ${d.neo4jLatencyMs}ms` : "Awaiting connection"}
          </div>
        </section>

        <section className={styles.grid}>
          <GlassCard title="Knowledge Base" className={styles.knowledgeBase}>
            <div className={styles.docsGrid}>
              {support.data.knowledgeBase.length > 0
                ? support.data.knowledgeBase.map((entry: KnowledgeEntry) => (
                  <article key={entry.id}>
                    <strong>{entry.title}</strong>
                    <p>{entry.description}</p>
                  </article>
                ))
                : (
                  <>
                    <article>
                      <strong>Loading...</strong>
                      <p>Connecting to the graph to populate knowledge base entries.</p>
                    </article>
                  </>
                )}
            </div>
          </GlassCard>

          <GlassCard title="AI Mentor" accent="purple">
            <p className={styles.copy}>
              {d.totalNodes > 0
                ? `Your ${d.totalNodes}-node graph is ready for mentor queries. Get graph-grounded guidance backed by your current cluster state.`
                : "Stuck on skill mapping or a role pivot? Trigger the mentor for graph-grounded guidance backed by your current cluster state."}
            </p>
            <Link href="/ai-mentor" className={styles.primaryButton}>
              Initialize Mentor
            </Link>
          </GlassCard>
        </section>

        <GlassCard title="System Health Matrix" accent="green">
          <div className={styles.healthGrid}>
            <div>
              <span>Neural Engine</span>
              <strong>{d.neuralEngine}%</strong>
            </div>
            <div>
              <span>Neo4j Status</span>
              <strong>{d.neo4jStatus} — {d.neo4jLatencyMs}ms</strong>
            </div>
            <div>
              <span>Vector Store</span>
              <strong>{d.vectorStore}</strong>
            </div>
            <div>
              <span>Graph Density</span>
              <strong>{d.graphDensity}%</strong>
            </div>
            <div>
              <span>Total Nodes</span>
              <strong>{d.totalNodes}</strong>
            </div>
            <div>
              <span>Total Roles</span>
              <strong>{d.totalRoles}</strong>
            </div>
          </div>
        </GlassCard>

        {d.skillCategories.length > 0 && (
          <GlassCard title="Skill Category Breakdown" accent="blue">
            <div className={styles.healthGrid}>
              {d.skillCategories.map((cat: { name: string; count: number }) => (
                <div key={cat.name}>
                  <span>{cat.name}</span>
                  <strong>{cat.count} skills</strong>
                </div>
              ))}
            </div>
          </GlassCard>
        )}
      </div>
    </AppShell>
  );
}
