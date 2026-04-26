"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { GlassCard } from "@/components/GlassCard";
import { NodeGraph } from "@/components/NodeGraph";
import { useApi } from "@/lib/use-api";
import type { GraphPayload, SystemHealth } from "@/types/domain";
import styles from "@/styles/knowledge.module.css";

const emptyGraph = {
  nodes: [],
  edges: [],
  focusNodeId: undefined,
  totals: {
    connectedSkills: 0,
    graphDensity: 0,
    missingSkills: 0
  }
};

export default function KnowledgeGraphPage() {
  const searchParams = useSearchParams();
  const requestedFocus = searchParams.get("focus") ?? undefined;
  const [focus, setFocus] = useState<string | undefined>(undefined);
  const graph = useApi(
    `/api/skills${focus ? `?focus=${focus}` : ""}`,
    emptyGraph as GraphPayload
  );
  const clusterContext = useApi(
    focus || graph.data.focusNodeId
      ? `/api/skills?skillId=${focus ?? graph.data.focusNodeId}`
      : "/api/skills?heatmap=true",
    {
      context: null,
      heatmap: []
    } as {
      context: {
        id: string;
        name: string;
        description: string;
        marketRelevance: number;
        connectionDensity: number;
        connections: string[];
      } | null;
      heatmap: Array<{ skillId: string; skillName: string; demandScore: number; proficiency: number }>;
    },
    Boolean(focus || graph.data.focusNodeId)
  );
  const heatmap = useApi(
    "/api/skills?heatmap=true",
    {
      heatmap: []
    } as {
      heatmap: Array<{ skillId: string; skillName: string; demandScore: number; proficiency: number }>;
    }
  );
  const health = useApi(
    "/api/health",
    {
      health: {
        ok: false,
        name: "Neo4j",
        address: "bolt://localhost:7687",
        neuralEngine: 0,
        graphDensity: 0,
        neo4jLatencyMs: 0,
        vectorStore: "Inactive",
        totalNodes: 0
      }
    } as { health: SystemHealth }
  );

  useEffect(() => {
    if (requestedFocus && requestedFocus !== focus) {
      setFocus(requestedFocus);
    }
  }, [focus, requestedFocus]);

  useEffect(() => {
    if (!focus && graph.data.focusNodeId) {
      setFocus(graph.data.focusNodeId);
    }
  }, [focus, graph.data.focusNodeId]);

  return (
    <AppShell activeSection="Network" searchPlaceholder="Search clusters...">
      <div className={styles.page}>
        <section className={styles.hero}>
          <div>
            <span className={styles.kicker}>Knowledge Graph</span>
            <h1>Live skill architecture from Neo4j.</h1>
            <p>
              Expand nodes to trace related skills, role pressure, and real-time graph density
              around your most active clusters.
            </p>
          </div>
          <div className={styles.contextBadge}>
            {health.data.health.ok ? `${health.data.health.totalNodes} live nodes` : "Awaiting graph connection"}
          </div>
        </section>

        <section className={styles.grid}>
          <GlassCard className={styles.graphCard}>
            <NodeGraph
              nodes={graph.data.nodes}
              edges={graph.data.edges}
              focusNodeId={focus}
              onNodeSelect={setFocus}
            />
            <div className={styles.statsRow}>
              <div className={styles.statBlock}>
                <span>Connected Skills</span>
                <strong>{graph.data.totals.connectedSkills}</strong>
              </div>
              <div className={styles.statBlock}>
                <span>Graph Density</span>
                <strong>{graph.data.totals.graphDensity}%</strong>
              </div>
              <div className={styles.statBlock}>
                <span>Missing Skills</span>
                <strong>{graph.data.totals.missingSkills}</strong>
              </div>
            </div>
            <div className={styles.breadcrumbs}>
              <span>Knowledge Graph</span>
              <span>{clusterContext.data.context?.name ?? "Core Cluster"}</span>
              <span>{focus ?? "graph-focus"}</span>
            </div>
          </GlassCard>

          <div className={styles.sidebar}>
            <GlassCard eyebrow="Cluster Context" title={clusterContext.data.context?.name ?? "Focus Node"} accent="purple">
              <p className={styles.contextText}>
                {clusterContext.data.context?.description ??
                  "Select a node to inspect its market relevance, relationship density, and nearby skills."}
              </p>
              <div className={styles.contextMetric}>
                <span>Market Relevance</span>
                <strong>{clusterContext.data.context?.marketRelevance ?? 0}</strong>
              </div>
              <div className={styles.contextMetric}>
                <span>Connection Density</span>
                <strong>{clusterContext.data.context?.connectionDensity ?? 0}</strong>
              </div>
              <div className={styles.tagList}>
                {(clusterContext.data.context?.connections ?? []).map((connection: string) => (
                  <span key={connection}>{connection}</span>
                ))}
              </div>
            </GlassCard>

            <GlassCard eyebrow="Demand Heatmap" title="Target Pressure" accent="green">
              <div className={styles.heatmapList}>
                {heatmap.data.heatmap.map((item: { skillId: string; skillName: string; demandScore: number; proficiency: number }) => (
                  <div key={item.skillId} className={styles.heatmapRow}>
                    <div>
                      <strong>{item.skillName}</strong>
                      <span>Current {Math.round(item.proficiency)}%</span>
                    </div>
                    <b>{item.demandScore}</b>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
