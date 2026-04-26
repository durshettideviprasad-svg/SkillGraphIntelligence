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
        delimiter: segment.endsWith(".txt") ? "\t" : ",",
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

  const occupationRows =
    readCsv(["Occupation Data.txt", "occupation-data.csv", "onet-occupations.csv"]) ??
    (() => {
      throw new Error("Missing O*NET occupation data in data/raw.");
    })();

  const skillRows =
    readCsv(["Skills.txt", "skills.txt", "onet-skills.csv"]) ??
    (() => {
      throw new Error("Missing O*NET Skills.txt in data/raw.");
    })();

  const occupationMap = new Map<string, { title: string }>();

  const rolePayload: Array<{ id: string; slug: string; title: string }> = [];

  for (const row of occupationRows) {
    const code = pick(row, ["O*NET-SOC Code", "onetsoc_code", "code"]);
    const title = pick(row, ["Title", "title", "Occupation"]);

    if (!code || !title) {
      continue;
    }

    occupationMap.set(code, { title });
    rolePayload.push({
      id: code,
      slug: slugify(title),
      title
    });
  }

  await writeInBatches(rolePayload, async (batch) => {
    await executeWrite(
      `
        UNWIND $rows AS row
        MERGE (r:JobRole {id: row.id})
        SET
          r.slug = row.slug,
          r.name = row.title,
          r.description = coalesce(r.description, 'Imported from O*NET occupation data.'),
          r.salaryGrowth = coalesce(r.salaryGrowth, 18),
          r.marketPercentile = coalesce(r.marketPercentile, 76),
          r.updatedAt = datetime()
      `,
      { rows: batch }
    );
  });

  const skillPayload: Array<{ skillId: string; slug: string; name: string }> = [];
  const requiresPayload: Array<{ roleId: string; skillId: string; weight: number }> = [];

  for (const row of skillRows) {
    const code = pick(row, ["O*NET-SOC Code", "onetsoc_code"]);
    const elementName = pick(row, ["Element Name", "element_name", "skill"]);
    const scaleId = pick(row, ["Scale ID", "scale_id"]);
    const dataValue = Number(pick(row, ["Data Value", "data_value", "value"]) || "0");

    if (!code || !elementName || (scaleId && !["IM", "LV"].includes(scaleId))) {
      continue;
    }

    const occupation = occupationMap.get(code);

    if (!occupation) {
      continue;
    }

    const normalizedSkill = normalizeSkillName(elementName);
    const skillId = slugify(normalizedSkill);
    skillPayload.push({
      skillId,
      slug: skillId,
      name: elementName
    });

    const weight = Math.max(0.2, dataValue > 1 ? dataValue / 5 : dataValue);
    requiresPayload.push({
      roleId: code,
      skillId,
      weight
    });
  }

  await writeInBatches(skillPayload, async (batch) => {
    await executeWrite(
      `
        UNWIND $rows AS row
        MERGE (s:Skill {id: row.skillId})
        SET
          s.slug = row.slug,
          s.name = row.name,
          s.category = coalesce(s.category, 'O*NET'),
          s.description = coalesce(s.description, 'Imported from O*NET skill mappings.'),
          s.demandScore = coalesce(s.demandScore, 70),
          s.trendScore = coalesce(s.trendScore, 55),
          s.learningWeeks = coalesce(s.learningWeeks, 4),
          s.updatedAt = datetime()
      `,
      { rows: batch }
    );
  });

  await writeInBatches(requiresPayload, async (batch) => {
    await executeWrite(
      `
        UNWIND $rows AS row
        MATCH (r:JobRole {id: row.roleId})
        MATCH (s:Skill {id: row.skillId})
        MERGE (r)-[rel:REQUIRES]->(s)
        SET
          rel.weight = row.weight,
          rel.target = row.weight,
          rel.updatedAt = datetime()
      `,
      { rows: batch }
    );
  });

  console.log(`Imported ${occupationMap.size} O*NET roles.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
