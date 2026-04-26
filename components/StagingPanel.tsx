"use client";

import clsx from "clsx";
import type { ResumeExtraction } from "@/types/domain";
import { GlassCard } from "@/components/GlassCard";
import styles from "@/components/StagingPanel.module.css";

interface StagingPanelProps {
  extraction: ResumeExtraction | null;
  selectedIds: string[];
  onToggle: (skillId: string) => void;
  onCommit: () => void;
  onDiscard: () => void;
  committing?: boolean;
}

export function StagingPanel({
  extraction,
  selectedIds,
  onToggle,
  onCommit,
  onDiscard,
  committing
}: StagingPanelProps) {
  return (
    <GlassCard accent="purple" className={styles.panel}>
      <div className={styles.header}>
        <div>
          <div className={styles.title}>Staging Area</div>
          <div className={styles.subtitle}>
            {extraction?.fileName ?? "Newly extracted neural signatures"}
          </div>
        </div>
        <div className={styles.badge}>{selectedIds.length}/{extraction?.taxonomyMatchCount ?? 0} selected</div>
      </div>

      <div className={styles.skills}>
        {extraction?.skills.length ? (
          extraction.skills.map((skill) => {
            const checked = selectedIds.includes(skill.id);

            return (
              <label key={skill.id} className={clsx(styles.skillRow, checked && styles.checked)}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggle(skill.id)}
                />
                <div className={styles.skillBody}>
                  <div className={styles.skillHead}>
                    <strong>{skill.name}</strong>
                    <span>{Math.round(skill.confidence * 100)}%</span>
                  </div>
                  <span className={styles.skillSource}>Found in {skill.sourceSection}</span>
                  <div className={styles.progressTrack}>
                    <span
                      className={styles.progressFill}
                      style={{ width: `${Math.round(skill.confidence * 100)}%` }}
                    />
                  </div>
                </div>
              </label>
            );
          })
        ) : (
          <div className={styles.empty}>Upload a PDF or DOCX to populate the staging area.</div>
        )}
      </div>

      <div className={styles.footer}>
        <div className={styles.stats}>
          <span>Total Nodes Extracted</span>
          <strong>{extraction?.totalNodesExtracted ?? 0}</strong>
        </div>
        {extraction?.summary ? <p className={styles.summary}>{extraction.summary}</p> : null}
        <button
          className={styles.commit}
          type="button"
          onClick={onCommit}
          disabled={!extraction || !selectedIds.length || committing}
        >
          {committing ? "Committing..." : "Commit to Graph"}
        </button>
        <button className={styles.discard} type="button" onClick={onDiscard}>
          Discard All Extraction
        </button>
      </div>
    </GlassCard>
  );
}
