import { Users, FlaskConical, Merge } from "lucide-react";
import type { AnalyticsSeriesPoint, CareerPathStep, SkillGapCategory } from "@/types/domain";
import styles from "@/components/Charts.module.css";

interface LineTrendChartProps {
  points: AnalyticsSeriesPoint[];
}

interface RadarChartProps {
  categories: SkillGapCategory[];
}

interface VelocityBarsProps {
  values: Array<{ label: string; value: number; accent?: "blue" | "green" | "purple" }>;
}

interface PathwayMapProps {
  currentRole: string;
  targetRole: string;
  steps: CareerPathStep[];
  activeBranch?: string;
}

function buildPolyline(values: number[], width: number, height: number, padding: number) {
  if (!values.length) {
    return "";
  }

  const max = Math.max(...values, 1);
  return values
    .map((value, index) => {
      const x = padding + (index / Math.max(values.length - 1, 1)) * (width - padding * 2);
      const y = height - padding - (value / max) * (height - padding * 2);
      return `${x},${y}`;
    })
    .join(" ");
}

export function LineTrendChart({ points }: LineTrendChartProps) {
  const width = 740;
  const height = 280;
  const personal = buildPolyline(
    points.map((point) => point.personalGrowth),
    width,
    height,
    30
  );
  const market = buildPolyline(
    points.map((point) => point.marketGrowth),
    width,
    height,
    30
  );

  return (
    <div className={styles.chartWrap}>
      <svg viewBox={`0 0 ${width} ${height}`} className={styles.lineChart}>
        {[0.2, 0.4, 0.6, 0.8].map((step) => (
          <line
            key={step}
            x1="30"
            x2={width - 30}
            y1={height - 30 - step * (height - 60)}
            y2={height - 30 - step * (height - 60)}
            className={styles.gridLine}
          />
        ))}
        <polyline points={market} className={styles.marketLine} />
        <polyline points={personal} className={styles.personalLine} />
      </svg>
      <div className={styles.lineLabels}>
        {points.map((point) => (
          <span key={point.label}>{point.label}</span>
        ))}
      </div>
    </div>
  );
}

export function RadarChart({ categories }: RadarChartProps) {
  const size = 420;
  const center = size / 2;
  const radius = 145;
  const total = Math.max(categories.length, 1);
  const avgCurrent = categories.length
    ? Math.round(categories.reduce((sum, category) => sum + category.current, 0) / categories.length)
    : 0;
  const avgTarget = categories.length
    ? Math.round(categories.reduce((sum, category) => sum + category.target, 0) / categories.length)
    : 0;

  const toPoint = (value: number, index: number) => {
    const angle = (Math.PI * 2 * index) / total - Math.PI / 2;
    const scale = value / 100;
    return {
      x: center + Math.cos(angle) * radius * scale,
      y: center + Math.sin(angle) * radius * scale
    };
  };

  const currentPoints = categories.map((category, index) => toPoint(category.current, index));
  const targetPoints = categories.map((category, index) => toPoint(category.target, index));

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={styles.radarChart}>
      {[0.25, 0.5, 0.75, 1].map((scale) => (
        <circle
          key={scale}
          cx={center}
          cy={center}
          r={radius * scale}
          className={styles.radarRing}
        />
      ))}

      {categories.map((category, index) => {
        const angle = (Math.PI * 2 * index) / total - Math.PI / 2;
        const labelX = center + Math.cos(angle) * (radius + 28);
        const labelY = center + Math.sin(angle) * (radius + 28);
        return (
          <g key={category.name}>
            <line x1={center} y1={center} x2={labelX} y2={labelY} className={styles.radarAxis} />
            <text x={labelX} y={labelY} className={styles.radarLabel}>
              {category.name}
            </text>
          </g>
        );
      })}

      <polygon
        points={targetPoints.map((point) => `${point.x},${point.y}`).join(" ")}
        className={styles.targetPolygon}
      />
      <polygon
        points={currentPoints.map((point) => `${point.x},${point.y}`).join(" ")}
        className={styles.currentPolygon}
      />

      {targetPoints.map((point, index) => (
        <circle
          key={`target-${categories[index]?.name ?? index}`}
          cx={point.x}
          cy={point.y}
          r="4"
          className={styles.targetDot}
        />
      ))}

      {currentPoints.map((point, index) => (
        <circle
          key={`current-${categories[index]?.name ?? index}`}
          cx={point.x}
          cy={point.y}
          r="4"
          className={styles.currentDot}
        />
      ))}

      <circle cx={center} cy={center} r="34" className={styles.radarCore} />
      <text x={center} y={center - 2} className={styles.radarCenterLabel}>CURRENT</text>
      <text x={center} y={center + 16} className={styles.radarCenterValue}>
        {avgCurrent}% / {avgTarget}%
      </text>
    </svg>
  );
}

export function VelocityBars({ values }: VelocityBarsProps) {
  return (
    <div className={styles.velocityBars}>
      {values.map((value) => (
        <div key={value.label} className={styles.velocityColumn}>
          <div
            className={`${styles.bar} ${styles[value.accent ?? "blue"]}`}
            style={{ height: `${Math.max(16, value.value)}%` }}
          />
          <span>{value.label}</span>
        </div>
      ))}
    </div>
  );
}

export function PathwayMap({ currentRole, targetRole, steps, activeBranch, onBranchSelect }: PathwayMapProps & { onBranchSelect?: (role: string) => void }) {
  return (
    <div className={styles.branchMap}>
      <svg className={styles.branchSvg} preserveAspectRatio="none">
        <path d="M 130 50 L 250 50 Q 280 50 280 20 L 320 20" />
        <path d="M 130 50 L 320 50" />
        <path d="M 130 50 L 250 50 Q 280 50 280 80 L 320 80" />
      </svg>

      <div className={styles.branchLeft}>
        <div className={styles.currentNode}>
          <div className={styles.nodeIcon}>{"</>"}</div>
          <span>CURRENT ROLE</span>
          <strong>{currentRole}</strong>
        </div>
      </div>

      <div className={styles.branchRight}>
        <div className={styles.targetStack}>
          {steps.map((step, idx) => {
            const isActive = step.roleName === activeBranch;
            return (
              <div
                key={step.roleId}
                className={`${styles.targetRow} ${isActive ? styles.targetRowActive : ""}`}
                onClick={() => onBranchSelect?.(step.roleName)}
              >
                <div className={styles.trInfo}>
                  <div className={styles.trHeader}>
                    <strong>{step.roleName}</strong>
                    <span>{step.roleId.toUpperCase()}</span>
                  </div>
                  <div className={styles.trMetrics}>
                    <div>
                      <span>Match Prob.</span>
                      <strong>{Math.round(step.matchProbability)}%</strong>
                    </div>
                    <div>
                      <span>Salary Growth</span>
                      <strong>+{step.salaryGrowth}%</strong>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.iconStack}>
          {steps.map((step, idx) => (
            <div key={step.roleId + "_icon"} className={`${styles.tnBubble} ${styles[`tnBubble_${idx}`]}`}>
              <div className={styles.tnBubbleInner}>
                {idx === 0 ? <Users size={20} /> : idx === 1 ? <FlaskConical size={20} /> : <Merge size={20} />}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
