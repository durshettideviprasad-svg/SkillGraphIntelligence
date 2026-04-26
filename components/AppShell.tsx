"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, Bot, Search, Sparkles } from "lucide-react";
import clsx from "clsx";
import styles from "@/components/AppShell.module.css";
import { Sidebar } from "@/components/Sidebar";
import { useApi } from "@/lib/use-api";
import type { SystemHealth } from "@/types/domain";

interface AppShellProps {
  activeSection: "Network" | "Insights" | "Mentorship" | "Growth" | "Skills" | "Career" | "Gap";
  searchPlaceholder: string;
  children: React.ReactNode;
}

interface SearchResult {
  id: string;
  name: string;
  category: string;
  description: string;
  demandScore: number;
  kind: "skill" | "role";
  href: string;
}

const tabs: Array<AppShellProps["activeSection"]> = ["Network", "Insights", "Mentorship", "Growth"];

const tabRoutes: Record<string, string> = {
  Network: "/knowledge-graph",
  Insights: "/analytics",
  Mentorship: "/ai-mentor",
  Growth: "/",
  Skills: "/skills",
  Career: "/career-path",
  Gap: "/skill-gap"
};

export function AppShell({ activeSection, searchPlaceholder, children }: AppShellProps) {
  const health = useApi(
    "/api/health",
    {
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
    } as { health: SystemHealth }
  );

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const performSearch = useCallback(async (searchQuery: string) => {
    if (searchQuery.length < 2) {
      setResults([]);
      setShowDropdown(false);
      return;
    }

    setIsSearching(true);
    try {
      const [skillRes, roleRes] = await Promise.all([
        fetch(`/api/skills?query=${encodeURIComponent(searchQuery)}`),
        fetch(`/api/roles?query=${encodeURIComponent(searchQuery)}`)
      ]);
      const [skillData, roleData] = await Promise.all([skillRes.json(), roleRes.json()]);
      const skillResults: SearchResult[] = (skillData.results ?? []).map((item: SearchResult) => ({
        ...item,
        kind: "skill",
        href: `/knowledge-graph?focus=${item.id}`
      }));
      const roleResults: SearchResult[] = (roleData.roles ?? []).map((item: { id: string; name: string; description: string; marketPercentile: number }) => ({
        id: item.id,
        name: item.name,
        category: `Role · ${item.marketPercentile}th percentile`,
        description: item.description,
        demandScore: item.marketPercentile,
        kind: "role",
        href: `/career-path?role=${item.id}`
      }));
      setResults([...skillResults, ...roleResults].slice(0, 12));
      setShowDropdown(true);
    } catch {
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  }, []);

  const handleQueryChange = useCallback(
    (value: string) => {
      setQuery(value);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => performSearch(value), 300);
    },
    [performSearch]
  );

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
        setIsFocused(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className={styles.shell}>
      <Sidebar />
      <div className={styles.main}>
        <header className={styles.topbar}>
          <div className={styles.tabRow}>
            <span className={styles.wordmark}>The Neural Interface</span>
            <div className={styles.tabs}>
              {tabs.map((tab) => (
                <Link
                  key={tab}
                  href={tabRoutes[tab]}
                  className={tab === activeSection ? styles.activeTab : styles.tab}
                >
                  {tab}
                </Link>
              ))}
            </div>
          </div>

          <div className={styles.chrome}>
            <div className={styles.searchWrapper} ref={wrapperRef}>
              <label className={clsx(styles.search, isFocused && styles.searchFocused)}>
                <Search size={16} strokeWidth={1.8} />
                <input
                  type="text"
                  placeholder={searchPlaceholder}
                  value={query}
                  onChange={(e) => handleQueryChange(e.target.value)}
                  onFocus={() => {
                    setIsFocused(true);
                    if (query.length >= 2) setShowDropdown(true);
                  }}
                />
              </label>

              {showDropdown && (
                <div className={styles.searchDropdown}>
                  {isSearching ? (
                    <div className={styles.searchEmpty}>Searching graph...</div>
                  ) : results.length === 0 ? (
                    <div className={styles.searchEmpty}>
                      No skills found for &ldquo;{query}&rdquo;
                    </div>
                  ) : (
                    results.map((result) => (
                      <Link
                        key={`${result.kind}-${result.id}`}
                        href={result.href}
                        className={styles.searchResult}
                        onClick={() => {
                          setShowDropdown(false);
                          setQuery("");
                        }}
                      >
                        <div className={styles.searchResultInfo}>
                          <strong>{result.name}</strong>
                          <span>{result.description}</span>
                        </div>
                        <span className={styles.searchResultBadge}>{result.category}</span>
                      </Link>
                    ))
                  )}
                </div>
              )}
            </div>

            <button className={styles.iconButton} type="button" aria-label="Notifications">
              <Bell size={16} />
            </button>
            <Link href="/support" className={styles.statusPill}>
              <span className={health.data.health.ok ? styles.statusDotLive : styles.statusDotOff} />
              <strong>{health.data.health.ok ? "Optimal" : "Needs Attention"}</strong>
            </Link>
            <Link href="/ai-mentor" className={styles.assistantButton}>
              <Sparkles size={14} />
              <span>AI Assistant</span>
            </Link>
            <div className={styles.assistantOrb}>
              <Bot size={16} />
            </div>
          </div>
        </header>

        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
