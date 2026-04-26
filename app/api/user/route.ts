import { NextResponse } from "next/server";
import { getDashboardMetrics, getSystemHealth, getUserProfile } from "@/services/user.service";
import { withAuth, UserUpdateSchema } from "@/lib/api-validation";
import { executeUserWrite, runUserQuery } from "@/lib/db";

export const GET = withAuth(async (req, session) => {
  const exportRequested = req.nextUrl.searchParams.get("export") === "true";

  if (exportRequested) {
    const [userRows, relations] = await Promise.all([
      runUserQuery<{
        id: string;
        name: string;
        role: string;
        tagline: string;
        email: string | null;
        timezone: string | null;
        xp: number;
        rank: string;
      }>(
        session.id,
        `
          MATCH (u:User {id: $userId})
          RETURN
            u.id AS id,
            u.name AS name,
            coalesce(u.role, 'user') AS role,
            coalesce(u.tagline, '') AS tagline,
            u.email AS email,
            coalesce(u.timezone, 'UTC') AS timezone,
            coalesce(u.xp, 0) AS xp,
            coalesce(u.rank, 'Signal Initiate') AS rank
        `
      ),
      runUserQuery<{
        sourceId: string;
        sourceLabel: string;
        sourceKind: string;
        targetId: string;
        targetLabel: string;
        targetKind: string;
        relationship: string;
        properties: Record<string, unknown>;
      }>(
        session.id,
        `
          MATCH (u:User {id: $userId})-[rel]->(n)
          WHERE n:Skill OR n:JobRole OR n:Task OR n:LearningPath OR n:ResumeUpload OR n:Project OR n:Experience
          RETURN
            u.id AS sourceId,
            coalesce(u.name, u.id) AS sourceLabel,
            'user' AS sourceKind,
            coalesce(n.id, elementId(n)) AS targetId,
            coalesce(n.name, n.title, n.id, elementId(n)) AS targetLabel,
            head(labels(n)) AS targetKind,
            type(rel) AS relationship,
            properties(rel) AS properties
          UNION
          MATCH (u:User {id: $userId})-[:HAS_SKILL]->(s:Skill)-[rel]->(n)
          WHERE n:Skill OR n:SubSkill OR n:LearningPath OR n:Task
          RETURN
            s.id AS sourceId,
            s.name AS sourceLabel,
            'skill' AS sourceKind,
            coalesce(n.id, elementId(n)) AS targetId,
            coalesce(n.name, n.title, n.id, elementId(n)) AS targetLabel,
            head(labels(n)) AS targetKind,
            type(rel) AS relationship,
            properties(rel) AS properties
        `
      )
    ]);

    const user = userRows[0];
    const nodes = new Map<string, Record<string, unknown>>();

    if (user) {
      nodes.set(user.id, {
        id: user.id,
        label: user.name,
        kind: "User",
        properties: {
          role: user.role,
          tagline: user.tagline,
          email: user.email,
          timezone: user.timezone,
          xp: user.xp,
          rank: user.rank
        }
      });
    }

    for (const relation of relations) {
      if (!nodes.has(relation.sourceId)) {
        nodes.set(relation.sourceId, {
          id: relation.sourceId,
          label: relation.sourceLabel,
          kind: relation.sourceKind,
          properties: {}
        });
      }

      if (!nodes.has(relation.targetId)) {
        nodes.set(relation.targetId, {
          id: relation.targetId,
          label: relation.targetLabel,
          kind: relation.targetKind,
          properties: {}
        });
      }
    }

    const payload = {
      exportedAt: new Date().toISOString(),
      userId: session.id,
      nodes: [...nodes.values()],
      relationships: relations.map((relation) => ({
        source: relation.sourceId,
        target: relation.targetId,
        type: relation.relationship,
        properties: relation.properties ?? {}
      }))
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename=\"skillgraph-export-${session.id}.json\"`
      }
    });
  }

  const [profile, metrics, health] = await Promise.all([
    getUserProfile(session.id),
    getDashboardMetrics(session.id),
    getSystemHealth()
  ]);

  return NextResponse.json({
    profile,
    metrics,
    health
  });
});

const ALLOWED_USER_FIELDS = ["name", "role", "tagline", "timezone"] as const;

export const POST = withAuth(async (req, session, body) => {
  const raw = body ?? {};

  const updates: Record<string, unknown> = {};
  for (const key of ALLOWED_USER_FIELDS) {
    if (key in raw) {
      updates[key] = raw[key];
    }
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
  }

  await executeUserWrite(
    session.id,
    `
    MATCH (u:User {id: $userId})
    SET u += $updates, u.updatedAt = timestamp()
    `,
    { updates }
  );

  return NextResponse.json({ success: true });
}, UserUpdateSchema);
