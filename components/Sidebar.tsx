"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import {
  BarChart3,
  BrainCircuit,
  CircleHelp,
  FileText,
  Gauge,
  GitBranchPlus,
  LayoutDashboard,
  Network,
  Settings2
} from "lucide-react";
import {
  Sparkles,
  TrendingUp
} from "lucide-react";
import styles from "@/components/Sidebar.module.css";
import { useApi } from "@/lib/use-api";
import type { DashboardMetric, SystemHealth, UserProfile } from "@/types/domain";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/skills", label: "Skills", icon: Sparkles },
  { href: "/knowledge-graph", label: "Knowledge Graph", icon: Network },
  { href: "/skill-gap", label: "Skill Gap", icon: Gauge },
  { href: "/career-path", label: "Career Path", icon: GitBranchPlus },
  { href: "/resume-parse", label: "Resume Parse", icon: FileText },
  { href: "/ai-mentor", label: "AI Mentor", icon: BrainCircuit },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings2 },
  { href: "/support", label: "Support", icon: CircleHelp }
];

export function Sidebar() {
  const pathname = usePathname();
  const user = useApi(
    "/api/user",
    {
      profile: {
        id: "alex-rivera",
        name: "Alex Rivera",
        role: "Senior Data Analyst",
        tagline: "Neural intelligence operator",
        xp: 1240,
        rank: "Elite Class B",
        trackedSkills: 0,
        certifications: 0,
        activeCareerPaths: 0,
        explorationStreak: 0
      },
      metrics: [],
      health: {
        ok: false,
        name: "Neo4j",
        address: "bolt://localhost:7687",
        neuralEngine: 0,
        graphDensity: 0,
        neo4jLatencyMs: 0,
        vectorStore: "Inactive",
        totalNodes: 0
      }
    } as {
      profile: UserProfile;
      metrics: DashboardMetric[];
      health: SystemHealth;
    }
  );

  const profileName = user.data.profile?.name ?? "User";
  const initials = profileName
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "U";

  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <span className={styles.brandTitle}>SkillGraph AI</span>
        <span className={styles.brandSubtitle}>AI Synapse Active</span>
      </div>

      <nav className={styles.nav}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(styles.link, active && styles.active)}
            >
              <Icon size={20} strokeWidth={1.8} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className={styles.promo}>
        <span className={styles.promoLabel}>Neural Bandwidth</span>
        <div className={styles.progressTrack}>
          <span
            className={styles.progressFill}
            style={{ width: `${Math.max(18, Math.min(100, user.data.health.neuralEngine))}%` }}
          />
        </div>
        <span className={styles.promoMeta}>
          {user.data.health.ok ? `${user.data.health.graphDensity}% graph density` : "Database link required"}
        </span>
        <button className={styles.promoButton} type="button">
          Upgrade to Pro
        </button>
      </div>

      <div className={styles.profile}>
        <div className={styles.avatar}>{initials}</div>
        <div>
          <div className={styles.profileName}>{profileName}</div>
          <div className={styles.profileRole}>{user.data.profile?.role ?? "user"}</div>
        </div>
      </div>
    </aside>
  );
}
