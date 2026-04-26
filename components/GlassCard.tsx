import clsx from "clsx";
import styles from "@/components/GlassCard.module.css";

interface GlassCardProps {
  eyebrow?: string;
  title?: string;
  accent?: "blue" | "green" | "purple" | "red" | "yellow";
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

export function GlassCard({ eyebrow, title, accent = "blue", className, style, children }: GlassCardProps) {
  return (
    <section className={clsx(styles.card, styles[accent], className)} style={style}>
      {(eyebrow || title) && (
        <header className={styles.header}>
          {eyebrow ? <span className={styles.eyebrow}>{eyebrow}</span> : null}
          {title ? <h3 className={styles.title}>{title}</h3> : null}
        </header>
      )}
      {children}
    </section>
  );
}
