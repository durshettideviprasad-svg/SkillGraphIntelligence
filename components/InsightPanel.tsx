import clsx from "clsx";
import styles from "@/components/InsightPanel.module.css";
import { GlassCard } from "@/components/GlassCard";

interface InsightPanelProps {
  title: string;
  description: string;
  accent?: "blue" | "green" | "purple" | "red";
  primaryAction?: string;
  secondaryAction?: string;
  onPrimaryAction?: () => void;
  onSecondaryAction?: () => void;
  className?: string;
}

export function InsightPanel({
  title,
  description,
  accent = "purple",
  primaryAction,
  secondaryAction,
  onPrimaryAction,
  onSecondaryAction,
  className
}: InsightPanelProps) {
  return (
    <GlassCard title={title} accent={accent} className={clsx(styles.panel, className)}>
      <p className={styles.description}>{description}</p>
      {(primaryAction || secondaryAction) && (
        <div className={styles.actions}>
          {primaryAction ? (
            <button className={styles.primary} type="button" onClick={onPrimaryAction}>
              {primaryAction}
            </button>
          ) : null}
          {secondaryAction ? (
            <button className={styles.secondary} type="button" onClick={onSecondaryAction}>
              {secondaryAction}
            </button>
          ) : null}
        </div>
      )}
    </GlassCard>
  );
}
