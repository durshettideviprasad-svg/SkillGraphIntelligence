import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "csv-parse/sync";
import { executeWrite, verifyConnection } from "@/lib/neo4j";
import { ensureSchema } from "@/lib/schema";
import { loadLocalEnv } from "@/scripts/_load-env";
import { normalizeSkillName, slugify } from "@/utils/normalize";

loadLocalEnv();

type CsvRow = Record<string, string>;
const BATCH_SIZE = 500;

function readCsv(pathSegments: string[]) {
  for (const segment of pathSegments) {
    const filePath = resolve(process.cwd(), "data", "raw", segment);

    if (existsSync(filePath)) {
      const content = readFileSync(filePath, "utf8");
      return parse(content, {
        columns: true,
        skip_empty_lines: true,
        bom: true,
        relax_column_count: true
      }) as CsvRow[];
    }
  }

  return null;
}

function pick(row: CsvRow, keys: string[]) {
  for (const key of keys) {
    if (row[key]) {
      return row[key];
    }
  }

  return "";
}

async function writeInBatches<T>(rows: T[], work: (batch: T[]) => Promise<void>) {
  for (let index = 0; index < rows.length; index += BATCH_SIZE) {
    await work(rows.slice(index, index + BATCH_SIZE));
  }
}

async function main() {
  await verifyConnection();
  await ensureSchema();

  const skillRows =
    readCsv(["skills_en.csv", "skills.csv", "esco-skills.csv"]) ??
    (() => {
      throw new Error("Missing ESCO skill CSV in data/raw (expected skills_en.csv or esco-skills.csv).");
    })();

  const relationRows = readCsv([
    "skillSkillRelations_en.csv",
    "skillSkillRelations.csv",
    "esco-skill-relations.csv"
  ]);

  const trendRows = readCsv(["stackoverflow-trends.csv", "stack-overflow-trends.csv"]) ?? [];
  const trendMap = new Map<string, number>();

  for (const row of trendRows) {
    const name = normalizeSkillName(pick(row, ["skill", "name", "technology"]));
    const trend = Number(pick(row, ["trendScore", "trend", "desiredPercent", "desired_pct"]) || "0");

    if (name) {
      trendMap.set(name, trend);
    }
  }

  const skillPayload: Array<{
    id: string;
    slug: string;
    name: string;
    description: string;
    aliases: string[];
    trendScore: number;
  }> = [];

  for (const row of skillRows) {
    const name = pick(row, ["Concept PT", "preferredLabel", "name", "skill"]);
    const uri = pick(row, ["Concept URI", "conceptUri", "uri"]) || slugify(name);
    const description = pick(row, ["Definition", "description"]);
    const aliases = pick(row, ["Alt Labels", "altLabels", "alternativeLabels"])
      .split(/[|;]/)
      .map((value) => value.trim())
      .filter(Boolean);
    const normalized = normalizeSkillName(name);

    if (!name) {
      continue;
    }

    skillPayload.push({
      id: uri,
      slug: slugify(name),
      name,
      description,
      aliases,
      trendScore: trendMap.get(normalized) ?? 0
    });
  }

  await writeInBatches(skillPayload, async (batch) => {
    await executeWrite(
      `
        UNWIND $rows AS row
        MERGE (s:Skill {id: row.id})
        SET
          s.slug = row.slug,
          s.name = row.name,
          s.category = coalesce(s.category, 'ESCO'),
          s.description = CASE WHEN row.description = '' THEN coalesce(s.description, 'Imported from ESCO.') ELSE row.description END,
          s.aliases = row.aliases,
          s.trendScore = CASE WHEN row.trendScore = 0 THEN coalesce(s.trendScore, 55) ELSE row.trendScore END,
          s.demandScore = coalesce(s.demandScore, 68),
          s.learningWeeks = coalesce(s.learningWeeks, 3),
          s.updatedAt = datetime()
      `,
      { rows: batch }
    );
  });

  const relationPayload: Array<{ left: string; right: string }> = [];

  for (const row of relationRows ?? []) {
    const left = pick(row, ["Concept URI 1", "sourceUri", "source", "leftUri"]);
    const right = pick(row, ["Concept URI 2", "targetUri", "target", "rightUri"]);
    const relationType = pick(row, ["relationType", "Relationship type", "relation"]) || "related";

    if (!left || !right || left === right || !relationType.toLowerCase().includes("related")) {
      continue;
    }

    relationPayload.push({ left, right });
  }

  await writeInBatches(relationPayload, async (batch) => {
    await executeWrite(
      `
        UNWIND $rows AS row
        MATCH (source:Skill {id: row.left})
        MATCH (target:Skill {id: row.right})
        MERGE (source)-[rel:RELATED_TO]-(target)
        SET rel.weight = coalesce(rel.weight, 0.55), rel.updatedAt = datetime()
      `,
      { rows: batch }
    );
  });

  console.log(`Imported ${skillRows.length} ESCO skill rows.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
