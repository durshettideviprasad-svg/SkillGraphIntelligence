import { clamp } from "@/utils/normalize";

export interface ResumeSectionMap {
  summary: string;
  skills: string;
  projects: string;
  experience: string;
  education: string;
  fallback: string;
}

const SECTION_HEADINGS: Record<keyof ResumeSectionMap, string[]> = {
  summary: ["summary", "profile", "about", "objective"],
  skills: ["skills", "technical skills", "core competencies", "tooling"],
  projects: ["projects", "selected projects", "project experience"],
  experience: ["experience", "work experience", "employment", "professional experience"],
  education: ["education", "certifications", "training"],
  fallback: []
};

export function cleanResumeText(text: string): string {
  return text
    .replace(/\u0000/g, " ")
    .replace(/\r/g, "\n")
    .replace(/\t/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ ]{2,}/g, " ")
    .trim();
}

export function splitResumeSections(text: string): ResumeSectionMap {
  const lines = cleanResumeText(text)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const sections: ResumeSectionMap = {
    summary: "",
    skills: "",
    projects: "",
    experience: "",
    education: "",
    fallback: lines.join("\n")
  };

  let activeSection: keyof ResumeSectionMap = "summary";

  for (const line of lines) {
    const normalized = line.toLowerCase().replace(/[^a-z ]/g, "").trim();
    const headingEntry = Object.entries(SECTION_HEADINGS).find(([, aliases]) =>
      aliases.includes(normalized)
    );

    if (headingEntry) {
      activeSection = headingEntry[0] as keyof ResumeSectionMap;
      continue;
    }

    sections[activeSection] = `${sections[activeSection]}\n${line}`.trim();
  }

  return sections;
}

export function extractBulletGroups(sectionText: string, limit = 6): string[] {
  const groups = sectionText
    .split(/\n(?=[A-Z][^\n]{2,60}$)|\n[-*•]/g)
    .map((item) => item.replace(/^[-*•]\s*/, "").trim())
    .filter((item) => item.length > 10);

  return groups.slice(0, limit);
}

export function rankMatch(section: string, occurrences: number): number {
  const sectionWeight =
    section === "skills"
      ? 0.32
      : section === "projects"
        ? 0.24
        : section === "experience"
          ? 0.22
          : 0.16;

  return clamp(sectionWeight + Math.min(occurrences * 0.11, 0.48), 0.2, 0.99);
}

export function summarizeResume(text: string): string {
  const firstChunk = cleanResumeText(text)
    .split(/(?<=[.!?])\s+/)
    .slice(0, 2)
    .join(" ");

  return firstChunk || "Resume parsed and staged for graph enrichment.";
}
