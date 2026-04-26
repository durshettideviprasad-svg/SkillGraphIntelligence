"use client";

import { useState, useEffect } from "react";
import { Search, Plus, Minus, Star, TrendingUp, BookOpen } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { GlassCard } from "@/components/GlassCard";
import { motion, AnimatePresence } from "framer-motion";
import styles from "@/styles/skills.module.css";

interface Skill {
  id: string;
  name: string;
  category: string;
  description: string;
  demandScore: number;
  learningWeeks: number;
  proficiency?: number;
}

const CATEGORIES = ["All", "Core", "ML Core", "GenAI", "Architecture", "Deployment", "Graphs"];

export default function SkillsPage() {
  const [allSkills, setAllSkills] = useState<Skill[]>([]);
  const [userSkills, setUserSkills] = useState<Skill[]>([]);
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/skills?all=true", { credentials: "include" }).then(r => r.json()),
      fetch("/api/skills?mine=true", { credentials: "include" }).then(r => r.json())
    ]).then(([all, mine]) => {
      setAllSkills(all.skills ?? []);
      setUserSkills(mine.skills ?? []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const searchSkills = async (q: string) => {
    if (!q.trim()) {
      const res = await fetch("/api/skills?all=true", { credentials: "include" });
      setAllSkills((await res.json()).skills ?? []);
      return;
    }
    setSearching(true);
    const res = await fetch(`/api/skills?query=${encodeURIComponent(q)}`, { credentials: "include" });
    const data = await res.json();
    setAllSkills(data.results ?? []);
    setSearching(false);
  };

  const addSkill = async (skill: Skill) => {
    setAdding(skill.id);
    await fetch("/api/skills", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ skillId: skill.id, proficiency: 0.5 })
    });
    setUserSkills(prev => [...prev, { ...skill, proficiency: 0.5 }]);
    setAdding(null);
  };

  const removeSkill = async (skillId: string) => {
    await fetch("/api/skills", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ skillId })
    });
    setUserSkills(prev => prev.filter(s => s.id !== skillId));
  };

  const filtered = allSkills.filter((s: Skill) => {
    const matchesCat = activeCategory === "All" || s.category === activeCategory;
    const matchesQuery = !query || s.name.toLowerCase().includes(query.toLowerCase());
    const notOwned = !userSkills.some(us => us.id === s.id);
    return matchesCat && matchesQuery && notOwned;
  });

  if (loading) {
    return (
      <AppShell activeSection="Skills" searchPlaceholder="Search skills...">
        <div className={styles.loadingState}>
          <div className={styles.spinner} />
          <p>Loading skills...</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell activeSection="Skills" searchPlaceholder="Search skills...">
      <div className={styles.page}>
        <section className={styles.hero}>
          <div>
            <span className={styles.kicker}>Skill Library</span>
            <h1>Build your expertise graph.</h1>
            <p>
              Browse {allSkills.length} skills across {CATEGORIES.length - 1} categories.
              Select the skills you&apos;re learning to personalize your path.
            </p>
          </div>
        </section>

        {userSkills.length > 0 && (
          <section className={styles.ownedSection}>
            <h2>Your Skills ({userSkills.length})</h2>
            <div className={styles.ownedGrid}>
              {userSkills.map(skill => (
                <motion.div
                  key={skill.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className={styles.ownedCard}
                >
                  <div className={styles.ownedHeader}>
                    <span className={styles.ownedCategory}>{skill.category}</span>
                    <button
                      className={styles.removeBtn}
                      onClick={() => removeSkill(skill.id)}
                      aria-label={`Remove ${skill.name}`}
                    >
                      <Minus size={12} />
                    </button>
                  </div>
                  <h3>{skill.name}</h3>
                  <div className={styles.ownedMeta}>
                    <span>
                      <Star size={12} /> {Math.round((skill.proficiency ?? 0.5) * 100)}%
                    </span>
                    <span>
                      <TrendingUp size={12} /> {skill.demandScore} demand
                    </span>
                  </div>
                  <div className={styles.proficiencyBar}>
                    <div
                      className={styles.proficiencyFill}
                      style={{ width: `${(skill.proficiency ?? 0.5) * 100}%` }}
                    />
                  </div>
                </motion.div>
              ))}
            </div>
          </section>
        )}

        <GlassCard eyebrow="Explore Skills" title="Available Skills" className={styles.exploreCard}>
          <div className={styles.searchBar}>
            <Search size={16} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search skills..."
              value={query}
              onChange={e => {
                setQuery(e.target.value);
                searchSkills(e.target.value);
              }}
              className={styles.searchInput}
            />
          </div>

          <div className={styles.categoryTabs}>
            {CATEGORIES.map(cat => (
              <button
                key={cat}
                className={`${styles.catTab} ${activeCategory === cat ? styles.catTabActive : ""}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {searching ? (
            <div className={styles.loadingState}>
              <div className={styles.spinner} />
            </div>
          ) : filtered.length === 0 ? (
            <div className={styles.emptyState}>
              <BookOpen size={32} />
              <p>No skills found. Try a different search.</p>
            </div>
          ) : (
            <div className={styles.skillGrid}>
              <AnimatePresence mode="popLayout">
                {filtered.slice(0, 36).map(skill => (
                  <motion.div
                    key={skill.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className={styles.skillCard}
                  >
                    <div className={styles.skillHeader}>
                      <span className={styles.skillCategory}>{skill.category}</span>
                      <span className={styles.skillDemand}>
                        <TrendingUp size={10} /> {skill.demandScore}
                      </span>
                    </div>
                    <h3 className={styles.skillName}>{skill.name}</h3>
                    <p className={styles.skillDesc}>{skill.description}</p>
                    <div className={styles.skillFooter}>
                      <span>{skill.learningWeeks}w to learn</span>
                      <button
                        className={`${styles.addBtn} ${adding === skill.id ? styles.addBtnLoading : ""}`}
                        onClick={() => addSkill(skill)}
                        disabled={adding === skill.id}
                        aria-label={`Add ${skill.name}`}
                      >
                        <Plus size={14} /> Add
                      </button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </GlassCard>
      </div>
    </AppShell>
  );
}
