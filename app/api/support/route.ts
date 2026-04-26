import { NextResponse } from "next/server";
import { runQuery } from "@/lib/neo4j";
import { getSystemHealth } from "@/services/user.service";

export async function GET() {
    try {
        const health = await getSystemHealth();

        if (!health.ok) {
            return NextResponse.json({
                knowledgeBase: [
                    {
                        id: "neo4j-offline",
                        title: "Database Offline",
                        description: "Neo4j is not reachable on the configured local port. Start your Neo4j Desktop database, then refresh to restore graph-backed insights."
                    },
                    {
                        id: "resume-pipeline",
                        title: "Resume Pipeline",
                        description: "Resume parsing, skill staging, and graph commits are ready in the app, but they require the local graph database to be online before commits can persist."
                    },
                    {
                        id: "mentor-layer",
                        title: "Mentor Layer",
                        description: "The mentor experience is graph-grounded first. Once Neo4j is online, the mentor will resume using live traversals instead of offline fallback copy."
                    }
                ],
                diagnostics: {
                    neo4jStatus: "Disconnected",
                    neo4jLatencyMs: 0,
                    neuralEngine: 0,
                    graphDensity: 0,
                    vectorStore: "Offline",
                    totalNodes: 0,
                    skillCategories: [],
                    totalRoles: 0
                }
            });
        }

        const [skillStats, roleStats] = await Promise.all([
            runQuery<{ category: string; count: number }>(
                `MATCH (s:Skill)
                 RETURN s.category AS category, count(s) AS count
                 ORDER BY count DESC LIMIT 6`
            ),
            runQuery<{ count: number }>(
                `MATCH (r:JobRole) RETURN count(r) AS count`
            )
        ]);

        const totalSkillCategories = skillStats.length;
        const totalRoles = roleStats[0]?.count ?? 0;

        const knowledgeBase = [
            {
                id: "graph-basics",
                title: "Graph Basics",
                description: `Your graph currently holds ${health.totalNodes} live nodes across ${totalSkillCategories} skill categories and ${totalRoles} tracked job roles. Nodes, edges, and role requirements map onto skill clusters.`
            },
            {
                id: "ai-integration",
                title: "AI Integration",
                description: `Mentor responses are grounded in Neo4j traversals (${health.neo4jLatencyMs}ms avg latency) before optional LLM synthesis. The neural engine operates at ${health.neuralEngine}% capacity.`
            },
            {
                id: "career-path-logic",
                title: "Career Path Logic",
                description: `Trajectory simulations are driven by role overlap and related-skill bridge paths. Graph density at ${health.graphDensity}% powers ${totalRoles} career path calculations.`
            },
            {
                id: "resume-pipeline",
                title: "Resume Pipeline",
                description: `Resume uploads are parsed into skill candidates, matched against the ${health.totalNodes}-node taxonomy, and staged before committing to the live graph.`
            },
            {
                id: "skill-gap-engine",
                title: "Skill Gap Engine",
                description: `Gap analysis compares your verified skills against role requirements using weighted proficiency scoring and shortest-path bridge detection.`
            },
            {
                id: "data-sources",
                title: "Data Sources",
                description: `Skills are sourced from ESCO taxonomy data and Stack Overflow trends. ${skillStats.map(s => `${s.category}: ${s.count}`).join(", ") || "Categories loading..."}`
            }
        ];

        const diagnostics = {
            neo4jStatus: health.ok ? "Connected" : "Disconnected",
            neo4jLatencyMs: health.neo4jLatencyMs,
            neuralEngine: health.neuralEngine,
            graphDensity: health.graphDensity,
            vectorStore: health.vectorStore,
            totalNodes: health.totalNodes,
            skillCategories: skillStats.map(s => ({ name: s.category, count: s.count })),
            totalRoles
        };

        return NextResponse.json({ knowledgeBase, diagnostics });
    } catch (error) {
        return NextResponse.json(
            {
                error: error instanceof Error ? error.message : "Failed to load support data."
            },
            { status: 500 }
        );
    }
}
