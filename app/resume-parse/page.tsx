"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import { FileUp, LoaderCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { GlassCard } from "@/components/GlassCard";
import { StagingPanel } from "@/components/StagingPanel";
import type { ResumeExtraction } from "@/types/domain";
import { useApi } from "@/lib/use-api";
import styles from "@/styles/resume.module.css";

export default function ResumeParsePage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const latest = useApi("/api/resume", { extraction: null as ResumeExtraction | null });
  const [extraction, setExtraction] = useState<ResumeExtraction | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (latest.data.extraction) {
      setExtraction(latest.data.extraction);
      setSelectedIds(latest.data.extraction.skills.map((skill) => skill.id));
    }
  }, [latest.data.extraction]);

  async function handleUpload(file: File) {
    setUploading(true);
    setStatus("Scanning neural pathways...");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/resume", {
        method: "POST",
        body: formData
      });
      const payload = (await response.json()) as { extraction?: ResumeExtraction; error?: string };

      if (!response.ok || !payload.extraction) {
        throw new Error(payload.error ?? "Failed to parse resume.");
      }

      setExtraction(payload.extraction);
      setSelectedIds(payload.extraction.skills.map((skill) => skill.id));
      setStatus("Extraction complete. High-fidelity match detected.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Resume parsing failed.");
    } finally {
      setUploading(false);
    }
  }

  function toggleSkill(skillId: string) {
    setSelectedIds((current) =>
      current.includes(skillId) ? current.filter((value) => value !== skillId) : [...current, skillId]
    );
  }

  function discard() {
    setExtraction(null);
    setSelectedIds([]);
    setStatus("Staging area cleared locally.");
  }

  function commit() {
    if (!extraction) {
      return;
    }

    setCommitting(true);
    startTransition(() => {
      void (async () => {
        try {
          const response = await fetch("/api/resume", {
            method: "PUT",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              uploadId: extraction.uploadId,
              selectedSkillIds: selectedIds
            })
          });
          const payload = (await response.json()) as { committed?: { committedSkills: number }; error?: string };

          if (!response.ok) {
            throw new Error(payload.error ?? "Commit failed.");
          }

          setStatus(`Committed ${payload.committed?.committedSkills ?? selectedIds.length} skills into Neo4j.`);
          await latest.refresh();
        } catch (error) {
          setStatus(error instanceof Error ? error.message : "Commit failed.");
        } finally {
          setCommitting(false);
        }
      })();
    });
  }

  return (
    <AppShell activeSection="Mentorship" searchPlaceholder="Search neural nodes...">
      <div className={styles.page}>
        <section className={styles.hero}>
          <div>
            <span className={styles.kicker}>Neural Resume Parser</span>
            <h1>
              Deconstruct resumes into a <span>live skill graph.</span>
            </h1>
            <p>
              Upload a PDF or DOCX, extract skills, projects, and experience into a staging area,
              then commit curated nodes directly into Neo4j.
            </p>
          </div>
        </section>

        <section className={styles.grid}>
          <div className={styles.leftColumn}>
            <GlassCard className={styles.uploadCard}>
              <button
                className={styles.uploadDropzone}
                type="button"
                onClick={() => inputRef.current?.click()}
              >
                {uploading ? <LoaderCircle className={styles.spinner} size={34} /> : <FileUp size={40} />}
                <strong>Ingest Resume Data</strong>
                <span>Drop your PDF, DOCX, or plain text resume here to start extraction.</span>
                <b>Select File</b>
              </button>
              <input
                ref={inputRef}
                type="file"
                accept=".pdf,.doc,.docx,.txt"
                className={styles.hiddenInput}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    void handleUpload(file);
                  }
                }}
              />
            </GlassCard>

            <GlassCard title="Scanning Neural Pathways" accent="blue">
              <div className={styles.scanRow}>
                <span>{status ?? "Awaiting resume ingestion."}</span>
                <strong>{extraction ? `${Math.min(99, extraction.taxonomyMatchCount * 8)}%` : "0%"}</strong>
              </div>
              <div className={styles.progressTrack}>
                <span
                  className={styles.progressFill}
                  style={{ width: `${extraction ? Math.min(99, extraction.taxonomyMatchCount * 8) : 0}%` }}
                />
              </div>
              <div className={styles.scanStats}>
                <div>
                  <span>Taxonomy Match</span>
                  <strong>{extraction?.taxonomyMatchCount ?? 0} nodes</strong>
                </div>
                <div>
                  <span>Latency</span>
                  <strong>{extraction?.latencyMs ?? 0} ms</strong>
                </div>
              </div>
            </GlassCard>

            <GlassCard title="AI Recommendation" accent="purple">
              <p className={styles.recommendationCopy}>
                {extraction?.skills[0]
                  ? `We've detected strong evidence for ${extraction.skills[0].name} in the uploaded resume. Keeping it selected will immediately enrich your graph and downstream career-path recommendations.`
                  : "Parsed graph suggestions will appear here once the resume scan completes."}
              </p>
            </GlassCard>
          </div>

          <StagingPanel
            extraction={extraction}
            selectedIds={selectedIds}
            onToggle={toggleSkill}
            onCommit={commit}
            onDiscard={discard}
            committing={committing}
          />
        </section>
      </div>
    </AppShell>
  );
}
