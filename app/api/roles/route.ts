import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/lib/api-validation";
import { runQuery } from "@/lib/neo4j";
import { runUserQuery, executeUserWrite } from "@/lib/db";

export const GET = withAuth(async (req, session) => {
  const query = req.nextUrl.searchParams.get("query");

  const rows = await runQuery<{
    id: string; name: string; slug: string;
    description: string; salaryGrowth: number; marketPercentile: number;
    skillCount: number;
  }>(
    `
      MATCH (r:JobRole)
      WHERE $query IS NULL
         OR toLower(r.name) CONTAINS toLower($query)
         OR toLower(coalesce(r.slug, '')) CONTAINS toLower($query)
         OR toLower(coalesce(r.description, '')) CONTAINS toLower($query)
      OPTIONAL MATCH (r)-[:REQUIRES]->(s:Skill)
      RETURN
        r.id AS id,
        r.name AS name,
        r.slug AS slug,
        coalesce(r.description, '') AS description,
        coalesce(r.salaryGrowth, 0) AS salaryGrowth,
        coalesce(r.marketPercentile, 0) AS marketPercentile,
        count(DISTINCT s) AS skillCount
      ORDER BY r.marketPercentile DESC
      LIMIT 12
    `,
    { query }
  );
  return NextResponse.json({ roles: rows });
});

export const POST = withAuth(async (req, session) => {
  const body = await req.json();
  const { roleId } = body;

  if (!roleId) {
    return NextResponse.json({ error: "roleId is required" }, { status: 400 });
  }

  await executeUserWrite(
    session.id,
    `
      MATCH (u:User {id: $userId})
      MATCH (r:JobRole {id: $roleId})
      MERGE (u)-[:INTERESTED_IN]->(r)
    `,
    { roleId }
  );

  return NextResponse.json({ success: true });
});

export const DELETE = withAuth(async (req, session) => {
  const body = await req.json();
  const { roleId } = body;

  if (!roleId) {
    return NextResponse.json({ error: "roleId is required" }, { status: 400 });
  }

  await executeUserWrite(
    session.id,
    `
      MATCH (u:User {id: $userId})-[ir:INTERESTED_IN]->(r:JobRole {id: $roleId})
      DELETE ir
    `,
    { roleId }
  );

  return NextResponse.json({ success: true });
});
