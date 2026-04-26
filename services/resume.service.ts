import { randomUUID } from "node:crypto";
import mammoth from "mammoth";
import pdfParse from "pdf-parse";
import { executeUserWrite, runUserQuery } from "@/lib/db";
import { getSkillTaxonomy } from "@/services/skill.service";
import type {
  ResumeExperience,
  ResumeExtraction,
  ResumeProject,
  ResumeSkillCandidate
} from "@/types/domain";
import { normalizeSkillName, slugify } from "@/utils/normalize";
import {
  cleanResumeText,
  extractBulletGroups,
  rankMatch,
  splitResumeSections,
  summarizeResume
} from "@/utils/resume";

interface UploadFile {
  name: string;
  type: string;
  buffer: Buffer;
}

async function extractText(file: UploadFile) {
  const lowerName = file.name.toLowerCase();

  if (file.type.includes("pdf") || lowerName.endsWith(".pdf")) {
    const result = await pdfParse(file.buffer);
    return cleanResumeText(result.text);
  }

  if (
    file.type.includes("word") ||
    lowerName.endsWith(".docx") ||
    lowerName.endsWith(".doc")
  ) {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    return cleanResumeText(result.value);
  }

  return cleanResumeText(file.buffer.toString("utf8"));
}

function buildProjects(sectionText: string): ResumeProject[] {
  return extractBulletGroups(sectionText, 4).map((group, index) => {
    const [titleLine, ...rest] = group.split("\n");
    return {
      id: `project-${index + 1}`,
      title: titleLine.slice(0, 64),
      summary: rest.join(" ").trim() || titleLine,
      skills: []
    };
  });
}

function buildExperience(sectionText: string): ResumeExperience[] {
  return extractBulletGroups(sectionText, 4).map((group, index) => {
    const [titleLine, ...rest] = group.split("\n");
    const [title, company] = titleLine.split(/ at | @ /i);

    return {
      id: `experience-${index + 1}`,
      title: title.slice(0, 72),
      company: company?.slice(0, 72),
      summary: rest.join(" ").trim() || titleLine,
      skills: []
    };
  });
}

function extractSkillCandidates(
  sections: ReturnType<typeof splitResumeSections>,
  taxonomy: Awaited<ReturnType<typeof getSkillTaxonomy>>
) {
  const normalizedSections = {
    summary: normalizeSkillName(`${sections.summary}\n${sections.fallback}`),
    skills: normalizeSkillName(sections.skills),
    projects: normalizeSkillName(sections.projects),
    experience: normalizeSkillName(sections.experience)
  };

  const candidates: ResumeSkillCandidate[] = [];

  for (const skill of taxonomy) {
    const variants = [skill.name, ...skill.aliases].map(normalizeSkillName).filter(Boolean);
    const sightings: Array<{ section: string; occurrences: number }> = [];

    for (const [section, text] of Object.entries(normalizedSections)) {
      let occurrences = 0;

      for (const variant of variants) {
        if (!variant || variant.length < 2) {
          continue;
        }

        const escaped = variant.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const matches = text.match(new RegExp(`(^|\\b)${escaped}(\\b|$)`, "g"));
        occurrences += matches?.length ?? 0;
      }

      if (occurrences > 0) {
        sightings.push({ section, occurrences });
      }
    }

    if (!sightings.length) {
      continue;
    }

    const strongest = sightings.sort((left, right) => right.occurrences - left.occurrences)[0];
    candidates.push({
      id: `${skill.id}-${strongest.section}`,
      skillId: skill.id,
      name: skill.name,
      confidence: Number(rankMatch(strongest.section, strongest.occurrences).toFixed(2)),
      sourceSection: strongest.section,
      normalizedName: normalizeSkillName(skill.name),
      selected: true
    });
  }

  return candidates.sort((left, right) => right.confidence - left.confidence).slice(0, 12);
}

export async function parseResumeUpload(userId: string, file: UploadFile): Promise<ResumeExtraction> {
  const startedAt = Date.now();
  const extractedText = await extractText(file);
  const sections = splitResumeSections(extractedText);
  const taxonomy = await getSkillTaxonomy();
  const skills = extractSkillCandidates(sections, taxonomy);

  const projects = buildProjects(sections.projects || sections.fallback).map((project) => ({
    ...project,
    skills: skills
      .filter((skill) => normalizeSkillName(project.summary).includes(skill.normalizedName))
      .map((skill) => skill.name)
  }));

  const experience = buildExperience(sections.experience || sections.fallback).map((item) => ({
    ...item,
    skills: skills
      .filter((skill) => normalizeSkillName(item.summary).includes(skill.normalizedName))
      .map((skill) => skill.name)
  }));

  const uploadId = randomUUID();
  const extraction: ResumeExtraction = {
    uploadId,
    fileName: file.name,
    extractedText,
    skills,
    projects,
    experience,
    summary: summarizeResume(extractedText),
    totalNodesExtracted: skills.length + projects.length + experience.length,
    taxonomyMatchCount: skills.length,
    latencyMs: Date.now() - startedAt
  };

  // User-scoped write
  await executeUserWrite(
    userId,
    `
      MATCH (u:User {id: $userId})
      MERGE (upload:ResumeUpload {id: $uploadId})
      SET
        upload.fileName = $fileName,
        upload.summary = $summary,
        upload.status = 'STAGED',
        upload.payloadJson = $payloadJson,
        upload.createdAt = datetime()
      MERGE (upload)-[:BELONGS_TO]->(u)
    `,
    {
      uploadId,
      fileName: file.name,
      summary: extraction.summary,
      payloadJson: JSON.stringify(extraction)
    }
  );

  return extraction;
}

export async function getLatestResumeExtraction(userId: string) {
  const rows = await runUserQuery<{ payloadJson: string }>(
    userId,
    `
      MATCH (upload:ResumeUpload)-[:BELONGS_TO]->(:User {id: $userId})
      RETURN upload.payloadJson AS payloadJson
      ORDER BY upload.createdAt DESC
      LIMIT 1
    `
  );

  if (!rows[0]?.payloadJson) {
    return null;
  }

  return JSON.parse(rows[0].payloadJson) as ResumeExtraction;
}

/**
 * Commit resume extraction with confidence-based auto-completion.
 * Only auto-completes tasks when confidence > threshold (default 0.8).
 * Lower confidence entries are suggested but NOT auto-applied.
 */
export async function commitResumeExtraction(
  userId: string,
  uploadId: string,
  selectedSkillIds?: string[],
  confidenceThreshold = 0.8
) {
  const rows = await runUserQuery<{ payloadJson: string }>(
    userId,
    `
      MATCH (upload:ResumeUpload {id: $uploadId})-[:BELONGS_TO]->(:User {id: $userId})
      RETURN upload.payloadJson AS payloadJson
      LIMIT 1
    `,
    { uploadId }
  );

  if (!rows[0]?.payloadJson) {
    throw new Error("Resume extraction not found.");
  }

  const extraction = JSON.parse(rows[0].payloadJson) as ResumeExtraction;
  const selected = extraction.skills.filter((skill) =>
    selectedSkillIds?.length
      ? selectedSkillIds.includes(skill.id) || selectedSkillIds.includes(skill.skillId ?? "")
      : skill.selected
  );

  // Separate high-confidence (auto-apply) from low-confidence (suggest only)
  const highConfidence = selected.filter(s => s.confidence >= confidenceThreshold);
  const lowConfidence = selected.filter(s => s.confidence < confidenceThreshold);

  for (const skill of highConfidence) {
    const skillId = skill.skillId ?? slugify(skill.name);

    await executeUserWrite(
      userId,
      `
        MATCH (u:User {id: $userId})
        MERGE (s:Skill {id: $skillId})
        SET
          s.name = coalesce(s.name, $name),
          s.slug = coalesce(s.slug, $slug),
          s.category = coalesce(s.category, 'Parsed'),
          s.description = coalesce(s.description, 'Parsed from staged resume evidence.'),
          s.demandScore = coalesce(s.demandScore, 60),
          s.trendScore = coalesce(s.trendScore, 55),
          s.learningWeeks = coalesce(s.learningWeeks, 3)
        MERGE (u)-[hs:HAS_SKILL]->(s)
        SET
          hs.proficiency = coalesce(hs.proficiency, $confidence),
          hs.confidence = $confidence,
          hs.lastVerifiedAt = datetime(),
          hs.source = 'resume-parse'
      `,
      {
        skillId,
        name: skill.name,
        slug: slugify(skill.name),
        confidence: skill.confidence
      }
    );
  }

  for (const project of extraction.projects) {
    const projectId = `${uploadId}-${project.id}`;
    await executeUserWrite(
      userId,
      `
        MATCH (u:User {id: $userId})
        MERGE (p:Project {id: $projectId})
        SET
          p.title = $title,
          p.summary = $summary,
          p.updatedAt = datetime()
        MERGE (u)-[:WORKED_ON]->(p)
      `,
      {
        projectId,
        title: project.title,
        summary: project.summary
      }
    );

    for (const skillName of project.skills) {
      await executeUserWrite(
        userId,
        `
          MATCH (p:Project {id: $projectId})
          MATCH (s:Skill {name: $skillName})
          MERGE (p)-[:USED_SKILL]->(s)
        `,
        { projectId, skillName }
      );
    }
  }

  for (const item of extraction.experience) {
    const experienceId = `${uploadId}-${item.id}`;
    await executeUserWrite(
      userId,
      `
        MATCH (u:User {id: $userId})
        MERGE (e:Experience {id: $experienceId})
        SET
          e.title = $title,
          e.company = $company,
          e.summary = $summary,
          e.updatedAt = datetime()
        MERGE (u)-[:INFORMS]->(e)
      `,
      {
        experienceId,
        title: item.title,
        company: item.company ?? "",
        summary: item.summary
      }
    );

    for (const skillName of item.skills) {
      await executeUserWrite(
        userId,
        `
          MATCH (e:Experience {id: $experienceId})
          MATCH (s:Skill {name: $skillName})
          MERGE (e)-[:USED_SKILL]->(s)
        `,
        { experienceId, skillName }
      );
    }
  }

  await executeUserWrite(
    userId,
    `
      MATCH (upload:ResumeUpload {id: $uploadId})
      SET
        upload.status = 'COMMITTED',
        upload.committedAt = datetime()
    `,
    { uploadId }
  );

  // Map high-confidence resume skills to tasks for instant progress
  if (highConfidence.length > 0) {
    const { mapResumeToTasks } = await import("@/services/task.service");
    await mapResumeToTasks(userId, highConfidence.map(s => s.name));
  }

  return {
    committedSkills: highConfidence.length,
    suggestedSkills: lowConfidence.map(s => ({ name: s.name, confidence: s.confidence })),
    projects: extraction.projects.length,
    experience: extraction.experience.length
  };
}
