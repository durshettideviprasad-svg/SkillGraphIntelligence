"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Target, BookOpen, Video, FileText, ChevronRight, CheckCircle2, Lock, Clock, TrendingUp, CheckSquare, Square, PlayCircle, BarChart3, Users, DollarSign } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { GlassCard } from "@/components/GlassCard";
import { motion } from "framer-motion";
import styles from "@/styles/career-path.module.css";

interface Role {
  id: string;
  name: string;
  description: string;
  salaryGrowth: number;
  marketPercentile: number;
}

interface LearningStep {
  skillId: string;
  skillName: string;
  category: string;
  importance: number;
  userProficiency: number;
  targetProficiency: number;
  estimatedWeeks: number;
  gap: number;
  resources: Array<{
    id: string; title: string; type: "video" | "article" | "book" | "course";
    url: string; provider: string; level: string; duration?: string;
  }>;
}

interface TodoItem {
  id: string;
  taskId: string;
  skillId: string;
  skillName: string;
  title: string;
  description: string;
  status: "pending" | "in_progress" | "completed";
  priority: "high" | "medium" | "low";
  xpReward: number;
  estimatedMinutes: number;
}

interface RoleCompatibility {
  roleId: string;
  roleName: string;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  marketDemand: {
    percentile: number;
    salaryRange: string;
    growthTrend: "rising" | "stable" | "declining";
  };
  compatibilityLevel: "excellent" | "good" | "moderate" | "low";
}

interface MarketDemandData {
  skillId: string;
  skillName: string;
  demandScore: number;
  salaryEstimate: number;
  trend: "rising" | "stable" | "declining";
}

interface LearningPath {
  targetRole: string;
  targetRoleName: string;
  readinessScore: number;
  totalSteps: number;
  estimatedWeeks: number;
  roleProgress: number;
  todoProgress: number;
  completedTodos: number;
  remainingTodos: number;
  roleCompleted: boolean;
  steps: LearningStep[];
  ownedSkills: string[];
  missingSkills: string[];
  todos: TodoItem[];
  compatibility: RoleCompatibility | null;
  marketDemand: MarketDemandData[];
}

const typeIcons = {
  video: Video,
  article: FileText,
  book: BookOpen,
  course: Target
};

export default function CareerPathPage() {
  const searchParams = useSearchParams();
  const skillParam = searchParams.get("skill");
  const roleParam = searchParams.get("role");
  
  const [roles, setRoles] = useState<Role[]>([]);
  const [myRoles, setMyRoles] = useState<Role[]>([]);
  const [path, setPath] = useState<LearningPath | null>(null);
  const [selectedRole, setSelectedRole] = useState<string>(roleParam || "senior-ai-engineer");
  const [loading, setLoading] = useState(true);
  const [changingRole, setChangingRole] = useState(false);
  const [activeTab, setActiveTab] = useState<"roadmap" | "todos" | "analysis">("roadmap");

  useEffect(() => {
    Promise.all([
      fetch("/api/learning-path?allRoles=true", { credentials: "include" }).then(r => r.json()),
      fetch("/api/learning-path?myRoles=true", { credentials: "include" }).then(r => r.json())
    ]).then(([all, mine]) => {
      setRoles(all.roles ?? []);
      setMyRoles(mine.roles ?? []);
      setLoading(false);
    });
  }, []);

  // Fetch skill-specific todos when navigating from skill gap
  useEffect(() => {
    if (skillParam) {
      fetch(`/api/learning-path?skillId=${skillParam}`, { credentials: "include" })
        .then(r => r.json())
        .then(data => {
          if (data.todos) {
            setPath({
              targetRole: skillParam,
              targetRoleName: skillParam.replace(/-/g, " "),
              readinessScore: 0,
              totalSteps: data.todos.length,
              estimatedWeeks: Math.ceil(data.todos.length * 2),
              roleProgress: 0,
              todoProgress: 0,
              completedTodos: 0,
              remainingTodos: data.todos.length,
              roleCompleted: false,
              steps: [],
              ownedSkills: [],
              missingSkills: data.todos.map((t: any) => t.skillName),
              todos: data.todos,
              compatibility: null,
              marketDemand: []
            });
            setActiveTab("todos");
          }
        });
    }
  }, [skillParam]);

  useEffect(() => {
    if (selectedRole && !skillParam) {
      setChangingRole(true);
      fetch(`/api/learning-path?roleId=${selectedRole}`, { credentials: "include" })
        .then(r => r.json())
        .then(data => {
          setPath(data.path);
          setChangingRole(false);
        })
        .catch(() => setChangingRole(false));
    }
  }, [selectedRole, skillParam]);

  const addRole = async (roleId: string) => {
    await fetch("/api/learning-path", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ action: "add", roleId })
    });
    const role = roles.find(r => r.id === roleId);
    if (role) setMyRoles(prev => [...prev, role]);
  };

  const startTask = async (taskId: string) => {
    const result = await fetch("/api/learning-path", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ action: "startTask", taskId, roleId: selectedRole })
    }).then(r => r.json());

    if (result.path) {
      setPath(result.path);
      return;
    }

    setPath(prev => prev ? {
      ...prev,
      todos: prev.todos.map(t => t.taskId === taskId ? { ...t, status: "in_progress" as const } : t)
    } : null);
  };

  const completeTask = async (taskId: string) => {
    const result = await fetch("/api/learning-path", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ 
        action: "completeTask", 
        taskId,
        roleId: selectedRole
      })
    }).then(r => r.json());
    
    if (result.success) {
      if (result.path) {
        setPath(result.path);
      } else {
        setPath(prev => prev ? {
          ...prev,
          todos: prev.todos.map(t => t.taskId === taskId ? { ...t, status: "completed" as const } : t)
        } : null);
      }
    }
  };

  const ownedSet = new Set(path?.ownedSkills ?? []);

  const getCompatibilityColor = (level: string) => {
    switch (level) {
      case "excellent": return "#10b981";
      case "good": return "#3b82f6";
      case "moderate": return "#f59e0b";
      case "low": return "#ef4444";
      default: return "#6b7280";
    }
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case "rising": return "↗";
      case "declining": return "↘";
      default: return "→";
    }
  };

  return (
    <AppShell activeSection="Career" searchPlaceholder="Search roles...">
      <div className={styles.page}>
        <section className={styles.hero}>
          <div>
            <span className={styles.kicker}>Career Path</span>
            <h1>Design your career trajectory.</h1>
            <p>
              Select a target role. We&apos;ll build a learning path with curated resources,
              track your progress with actionable todos, and analyze your market fit.
            </p>
          </div>
          {path && (
            <div className={styles.heroStats}>
              <div className={styles.heroStat}>
                <strong>{path.readinessScore}%</strong>
                <span>Ready</span>
              </div>
              <div className={styles.heroStat}>
                <strong>{path.roleProgress}%</strong>
                <span>Role Progress</span>
              </div>
              <div className={styles.heroStat}>
                <strong>{path.completedTodos}/{path.completedTodos + path.remainingTodos}</strong>
                <span>Tasks</span>
              </div>
            </div>
          )}
        </section>

        <section className={styles.rolesSection}>
          <h2>Target Roles</h2>
          <div className={styles.rolesGrid}>
            {roles.map(role => {
              const isSelected = selectedRole === role.id;
              const isMyRole = myRoles.some(r => r.id === role.id);
              return (
                <motion.button
                  key={role.id}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={`${styles.roleCard} ${isSelected ? styles.roleCardSelected : ""}`}
                  onClick={() => setSelectedRole(role.id)}
                >
                  <div className={styles.roleHeader}>
                    <h3>{role.name}</h3>
                    {isSelected && <CheckCircle2 size={16} className={styles.roleCheck} />}
                  </div>
                  <p className={styles.roleDesc}>{role.description}</p>
                  <div className={styles.roleMeta}>
                    <span>+{role.salaryGrowth}% salary</span>
                    <span>{role.marketPercentile}th percentile</span>
                  </div>
                  {!isMyRole && !isSelected && (
                    <button
                      className={styles.followBtn}
                      onClick={e => { e.stopPropagation(); addRole(role.id); }}
                    >
                      Follow
                    </button>
                  )}
                </motion.button>
              );
            })}
          </div>
        </section>

        {loading || changingRole ? (
          <div className={styles.loadingState}>
            <div className={styles.spinner} />
            <p>Building your learning path...</p>
          </div>
        ) : path && (
          <>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '24px' }}>
              <button
                onClick={() => setActiveTab("roadmap")}
                style={{
                  padding: '10px 20px',
                  borderRadius: '8px',
                  border: 'none',
                  background: activeTab === "roadmap" ? '#6366f1' : '#1f2937',
                  color: 'white',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <BookOpen size={16} /> Learning Roadmap
              </button>
              <button
                onClick={() => setActiveTab("todos")}
                style={{
                  padding: '10px 20px',
                  borderRadius: '8px',
                  border: 'none',
                  background: activeTab === "todos" ? '#6366f1' : '#1f2937',
                  color: 'white',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <CheckSquare size={16} /> Todo List ({path.todos?.filter(t => t.status !== "completed").length || 0})
              </button>
              <button
                onClick={() => setActiveTab("analysis")}
                style={{
                  padding: '10px 20px',
                  borderRadius: '8px',
                  border: 'none',
                  background: activeTab === "analysis" ? '#6366f1' : '#1f2937',
                  color: 'white',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <BarChart3 size={16} /> Role Analysis
              </button>
            </div>

            {activeTab === "roadmap" && (
              <section className={styles.pathSection}>
                <div className={styles.pathHeader}>
                  <h2>Learning Path: {path.targetRoleName}</h2>
                  <div className={styles.pathSummary}>
                    <span>{path.ownedSkills.length} mastered</span>
                    <ChevronRight size={14} />
                    <span>{path.missingSkills.length} to learn</span>
                    {path.roleCompleted ? (
                      <>
                        <ChevronRight size={14} />
                        <span>Role achieved</span>
                      </>
                    ) : null}
                  </div>
                </div>

                <div className={styles.stepsTimeline}>
                  {path.steps.map((step, idx) => {
                    const isOwned = ownedSet.has(step.skillName);
                    const Icon = typeIcons[step.resources[0]?.type] || BookOpen;
                    return (
                      <motion.div
                        key={step.skillId}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        className={`${styles.stepCard} ${isOwned ? styles.stepOwned : styles.stepMissing}`}
                      >
                        <div className={styles.stepNumber}>{idx + 1}</div>
                        <div className={styles.stepContent}>
                          <div className={styles.stepHeader}>
                            <h3>
                              {step.skillName}
                              {isOwned && <CheckCircle2 size={14} className={styles.ownedIcon} />}
                            </h3>
                            <span className={styles.stepCategory}>{step.category}</span>
                          </div>
                          <div className={styles.stepMeta}>
                            <span>
                              <TrendingUp size={12} /> {Math.round(step.importance * 100)}% importance
                            </span>
                            <span>
                              <Clock size={12} /> {step.estimatedWeeks} weeks
                            </span>
                            {step.userProficiency > 0 && (
                              <span>Your level: {Math.round(step.userProficiency * 100)}%</span>
                            )}
                          </div>
                          <div className={styles.progressBar}>
                            <div
                              className={styles.progressFill}
                              style={{ width: `${step.userProficiency * 100}%` }}
                            />
                            <div
                              className={styles.targetMarker}
                              style={{ left: `${step.targetProficiency * 100}%` }}
                            />
                          </div>
                          <div className={styles.resourcesList}>
                            {step.resources.slice(0, 3).map(res => {
                              const ResIcon = typeIcons[res.type] || BookOpen;
                              return (
                                <a
                                  key={res.id}
                                  href={res.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={styles.resourceLink}
                                >
                                  <ResIcon size={12} />
                                  <span>{res.title}</span>
                                  <span className={styles.resourceMeta}>{res.provider}</span>
                                </a>
                              );
                            })}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </section>
            )}

            {activeTab === "todos" && (
              <section className={styles.pathSection}>
                <div className={styles.pathHeader}>
                  <h2>Your Todo List for {path.targetRoleName}</h2>
                  <div className={styles.pathSummary}>
                    <span>{path.completedTodos} completed</span>
                    <ChevronRight size={14} />
                    <span>{path.remainingTodos} remaining</span>
                    <ChevronRight size={14} />
                    <span>{path.todoProgress}% done</span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '20px' }}>
                  {path.todos?.map((todo, idx) => (
                    <motion.div
                      key={todo.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.03 }}
                      style={{
                        background: todo.status === "completed" ? '#065f46' : todo.status === "in_progress" ? '#1e3a5f' : '#1f2937',
                        borderRadius: '12px',
                        padding: '16px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '16px',
                        opacity: todo.status === "completed" ? 0.7 : 1
                      }}
                    >
                      <button
                        onClick={() => todo.status !== "completed" && completeTask(todo.taskId)}
                        disabled={todo.status === "completed"}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: todo.status === "completed" ? 'default' : 'pointer',
                          color: todo.status === "completed" ? '#10b981' : '#6b7280'
                        }}
                      >
                        {todo.status === "completed" ? <CheckSquare size={24} /> : <Square size={24} />}
                      </button>
                      
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ 
                            textDecoration: todo.status === "completed" ? 'line-through' : 'none',
                            color: 'white',
                            fontWeight: 500
                          }}>
                            {todo.title}
                          </span>
                          <span style={{
                            fontSize: '11px',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            background: todo.priority === "high" ? '#dc2626' : todo.priority === "medium" ? '#d97706' : '#4b5563',
                            color: 'white'
                          }}>
                            {todo.priority.toUpperCase()}
                          </span>
                        </div>
                        <div style={{ fontSize: '13px', color: '#9ca3af', marginTop: '4px' }}>
                          {todo.skillName} • {todo.xpReward} XP • ~{todo.estimatedMinutes} min
                        </div>
                      </div>

                      {todo.status === "pending" && (
                        <button
                          onClick={() => startTask(todo.taskId)}
                          style={{
                            background: '#3b82f6',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '8px 16px',
                            color: 'white',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px'
                          }}
                        >
                          <PlayCircle size={14} /> Start
                        </button>
                      )}
                    </motion.div>
                  ))}

                  {!path.todos?.length && (
                    <GlassCard className={styles.emptyCard}>
                      <CheckSquare size={48} />
                      <h3>No Tasks Available</h3>
                      <p>Complete more skills to unlock tasks for this role.</p>
                    </GlassCard>
                  )}
                </div>
              </section>
            )}

            {activeTab === "analysis" && path.compatibility && (
              <section className={styles.pathSection}>
                <div className={styles.pathHeader}>
                  <h2>Role Compatibility Analysis</h2>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', marginTop: '20px' }}>
                  <GlassCard title="Compatibility Score" accent={path.compatibility.compatibilityLevel === "excellent" ? "green" : path.compatibility.compatibilityLevel === "good" ? "blue" : "yellow"}>
                    <div style={{ textAlign: 'center', padding: '20px 0' }}>
                      <div style={{ 
                        fontSize: '64px', 
                        fontWeight: 'bold',
                        color: getCompatibilityColor(path.compatibility.compatibilityLevel)
                      }}>
                        {path.compatibility.matchScore}%
                      </div>
                      <div style={{ color: '#9ca3af', marginTop: '8px' }}>
                        {path.compatibility.compatibilityLevel.toUpperCase()} MATCH
                      </div>
                    </div>
                  </GlassCard>

                  <GlassCard title="Market Demand" accent="purple">
                    <div style={{ padding: '10px 0' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                        <Users size={20} style={{ color: '#a78bfa' }} />
                        <div>
                          <div style={{ color: '#9ca3af', fontSize: '13px' }}>Market Percentile</div>
                          <div style={{ fontSize: '24px', fontWeight: 'bold' }}>{path.compatibility.marketDemand.percentile}th</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                        <DollarSign size={20} style={{ color: '#34d399' }} />
                        <div>
                          <div style={{ color: '#9ca3af', fontSize: '13px' }}>Salary Range</div>
                          <div style={{ fontSize: '24px', fontWeight: 'bold' }}>{path.compatibility.marketDemand.salaryRange}</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <TrendingUp size={20} style={{ 
                          color: path.compatibility.marketDemand.growthTrend === "rising" ? '#10b981' : 
                                 path.compatibility.marketDemand.growthTrend === "declining" ? '#ef4444' : '#6b7280'
                        }} />
                        <div>
                          <div style={{ color: '#9ca3af', fontSize: '13px' }}>Growth Trend</div>
                          <div style={{ fontSize: '20px', fontWeight: 'bold' }}>
                            {getTrendIcon(path.compatibility.marketDemand.growthTrend)} {path.compatibility.marketDemand.growthTrend.toUpperCase()}
                          </div>
                        </div>
                      </div>
                    </div>
                  </GlassCard>

                  <GlassCard title="Matched Skills" accent="green">
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {path.compatibility.matchedSkills.map(skill => (
                        <span key={skill} style={{
                          background: '#065f46',
                          color: '#10b981',
                          padding: '6px 12px',
                          borderRadius: '6px',
                          fontSize: '13px'
                        }}>
                          {skill}
                        </span>
                      ))}
                      {!path.compatibility.matchedSkills.length && (
                        <span style={{ color: '#6b7280' }}>No matched skills yet</span>
                      )}
                    </div>
                  </GlassCard>

                  <GlassCard title="Skills to Develop" accent="red">
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {path.compatibility.missingSkills.map(skill => (
                        <span key={skill} style={{
                          background: '#7f1d1d',
                          color: '#fca5a5',
                          padding: '6px 12px',
                          borderRadius: '6px',
                          fontSize: '13px'
                        }}>
                          {skill}
                        </span>
                      ))}
                      {!path.compatibility.missingSkills.length && (
                        <span style={{ color: '#10b981' }}>All required skills acquired!</span>
                      )}
                    </div>
                  </GlassCard>

                  {path.marketDemand && path.marketDemand.length > 0 && (
                    <GlassCard title="Market Demand by Skill" accent="blue" style={{ gridColumn: '1 / -1' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                        {path.marketDemand.map(skill => (
                          <div key={skill.skillId} style={{
                            background: '#1f2937',
                            padding: '12px',
                            borderRadius: '8px'
                          }}>
                            <div style={{ fontWeight: 500, marginBottom: '8px' }}>{skill.skillName}</div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                              <span style={{ color: '#9ca3af' }}>Demand: {skill.demandScore}/100</span>
                              <span style={{ color: skill.trend === "rising" ? '#10b981' : '#6b7280' }}>
                                {getTrendIcon(skill.trend)}
                              </span>
                            </div>
                            <div style={{ fontSize: '13px', color: '#9ca3af', marginTop: '4px' }}>
                              ~${Math.round(skill.salaryEstimate/1000)}k/year
                            </div>
                          </div>
                        ))}
                      </div>
                    </GlassCard>
                  )}
                </div>
              </section>
            )}
          </>
        )}

        {!loading && !path && (
          <GlassCard className={styles.emptyCard}>
            <Target size={48} />
            <h3>Select a Target Role</h3>
            <p>Choose a role above to see your personalized learning path with resources.</p>
          </GlassCard>
        )}
      </div>
    </AppShell>
  );
}
