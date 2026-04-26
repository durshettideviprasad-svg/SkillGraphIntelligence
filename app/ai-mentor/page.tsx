"use client";

import { FormEvent, useEffect, useState } from "react";
import { SendHorizonal } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { GlassCard } from "@/components/GlassCard";
import { useApi } from "@/lib/use-api";
import styles from "@/styles/mentor.module.css";

type RoleOption = {
  id: string;
  name: string;
};

const emptyMentor = {
  mentor: {
    messages: [] as Array<{ id: string; role: "assistant" | "user"; content: string; timestamp: string }>,
    highlightedSkills: [] as string[],
    bridgeGap: "",
    nextStep: "",
    proactiveTip: "",
    targetRole: "",
    confidenceScore: 0,
    readiness: 0,
    provider: "fallback" as "gemini" | "openai" | "fallback",
    model: "",
    generatedFromGraph: false,
    suggestedActions: [] as string[],
    taskRecommendation: undefined as undefined | { id: string; reason: string }
  }
};

const fallbackRoles: RoleOption[] = [
  { id: "senior-ai-engineer", name: "Senior AI Engineer" },
  { id: "ml-engineer", name: "ML Engineer" },
  { id: "data-analyst", name: "Data Analyst" },
  { id: "product-architect", name: "Product Architect" },
  { id: "graph-data-engineer", name: "Graph Data Engineer" }
];

const presetQuestions = [
  "What should I learn next for my target role?",
  "Build me a 6-week learning path from my current skills.",
  "Which missing skill is blocking my role progress the most?",
  "How does my profile compare with market demand right now?"
];

export default function MentorPage() {
  const mentor = useApi("/api/mentor", emptyMentor);
  const roles = useApi<{ roles: RoleOption[] }>("/api/roles", { roles: fallbackRoles }, true);
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [selectedTarget, setSelectedTarget] = useState<string>("");

  const availableRoles = roles.data.roles?.length ? roles.data.roles : fallbackRoles;

  useEffect(() => {
    if (!selectedTarget && mentor.data?.mentor?.targetRole) {
      const matchingRole = availableRoles.find((role) => role.name === mentor.data.mentor.targetRole || role.id === mentor.data.mentor.targetRole);
      if (matchingRole) {
        setSelectedTarget(matchingRole.id);
      }
    }
  }, [availableRoles, mentor.data?.mentor?.targetRole, selectedTarget]);

  const currentTarget = selectedTarget || availableRoles[0]?.id || "senior-ai-engineer";
  const currentRole = availableRoles.find((role) => role.id === currentTarget);
  const currentTargetLabel = currentRole?.name || mentor.data?.mentor?.targetRole || "Senior AI Engineer";
  const confidence = mentor.data?.mentor?.confidenceScore ? Math.round(mentor.data.mentor.confidenceScore) : 72;

  async function sendQuestion(prompt: string) {
    setSending(true);
    try {
      const response = await fetch("/api/mentor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: prompt })
      });
      const payload = (await response.json()) as typeof emptyMentor;
      mentor.setData(payload);
      setQuestion("");
    } finally {
      setSending(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!question.trim()) return;
    await sendQuestion(question);
  }

  async function handleAnalyze() {
    setAnalyzing(true);
    setProgress(0);

    try {
      await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: {
            targetRole: currentTarget
          }
        })
      });
    } catch (error) {
      console.error("Failed to persist target role", error);
    }

    const interval = setInterval(() => {
      setProgress((value) => {
        if (value >= 100) {
          clearInterval(interval);
          setTimeout(() => {
            setAnalyzing(false);
            mentor.refresh();
          }, 350);
          return 100;
        }

        return value + 5;
      });
    }, 50);
  }

  return (
    <AppShell activeSection="Mentorship" searchPlaceholder="Query the neural network...">
      <div className={styles.page}>
        <section className={styles.leftColumn}>
          <div className={styles.headerBlock}>
            <span className={styles.kicker}>Neural Synthesis</span>
            <p>
              Your personal graph is active. The AI Mentor is mapping your current strengths,
              open skill gaps, and the fastest route toward your selected role.
            </p>
          </div>

          <GlassCard title="AI Mentor Analysis" className={styles.analysisCard}>
            <div className={styles.controlGroup}>
              <div className={styles.controlHeader}>
                <label>Graph Target</label>
                <span className={styles.metricPercent}>{confidence}%</span>
              </div>
              <select
                className={styles.selectBox}
                value={currentTarget}
                onChange={(event) => setSelectedTarget(event.target.value)}
              >
                {availableRoles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.controlGroup}>
              <div className={styles.controlHeader}>
                <label>Acquisition Velocity</label>
              </div>
              <select className={styles.selectBox} defaultValue="high">
                <option value="high">High (optimized)</option>
                <option value="medium">Medium (balanced)</option>
                <option value="low">Low (passive)</option>
              </select>
            </div>

            <button className={styles.activateBtn} onClick={handleAnalyze} disabled={analyzing}>
              {analyzing ? "Analyzing Graph..." : "Activate Graph Analysis"}
            </button>

            <div className={styles.progressContainer}>
              <div className={styles.progressHeader}>
                <span>Analysis {progress === 100 ? "complete" : "in progress"}</span>
                <span>{progress}%</span>
              </div>
              <div className={styles.progressBar}>
                <div className={styles.progressFill} style={{ width: `${progress}%` }} />
              </div>
            </div>

            <div className={styles.metaRow}>
              <span>{mentor.data.mentor.generatedFromGraph ? "Graph grounded" : "Fallback guidance"}</span>
              <span>{mentor.data.mentor.provider} · {mentor.data.mentor.model || "fallback"}</span>
            </div>
          </GlassCard>

          <GlassCard className={styles.tipCard} accent="green">
            <div className={styles.tipHeader}>
              <span className={styles.tipTitle}>Proactive tip</span>
              <span className={styles.sparkle}>*</span>
            </div>
            <p>{mentor.data.mentor.proactiveTip || "Run an analysis to receive a graph-grounded next move."}</p>
            <div className={styles.readinessBlock}>
              <span>Role readiness</span>
              <strong>{mentor.data.mentor.readiness ?? 0}%</strong>
            </div>
            {mentor.data.mentor.taskRecommendation ? (
              <div className={styles.taskCue}>
                <strong>Next task</strong>
                <p>{mentor.data.mentor.taskRecommendation.reason}</p>
              </div>
            ) : null}
            <div className={styles.quickActions}>
              {(mentor.data.mentor.suggestedActions ?? []).map((action) => (
                <button
                  key={action}
                  type="button"
                  className={styles.quickActionBtn}
                  onClick={() => void sendQuestion(`Help me act on this next step: ${action}`)}
                >
                  {action}
                </button>
              ))}
            </div>
          </GlassCard>
        </section>

        <section className={styles.centerColumn}>
          <div className={styles.graphVisualization}>
            <div className={styles.ring} style={{ width: "200px", height: "200px" }} />
            <div className={styles.ring} style={{ width: "350px", height: "350px", opacity: 0.5 }} />
            <div className={styles.ring} style={{ width: "500px", height: "500px", opacity: 0.2 }} />

            <svg className={styles.connectionsSvg}>
              <path d="M 50% 50% L 65% 35%" className={styles.pathLine} strokeDasharray="4 4" />
              <path d="M 50% 50% L 50% 75%" className={styles.pathLine} />
            </svg>

            <div className={styles.nodeCenter}>U</div>
            <div className={styles.nodeLabelCenter}>Live skill graph</div>

            <div className={styles.nodeBranch} style={{ top: "35%", left: "65%" }}>
              <div className={styles.nodeDotPurple} />
              <span className={styles.branchLabel}>{currentTargetLabel}</span>
            </div>

            <div className={styles.nodeTarget} style={{ top: "75%", left: "50%" }}>
              <div className={styles.nodeIconGreen}>+</div>
              <div className={styles.targetLabelBlock}>
                <div className={styles.activeDot} />
                <span>Active role: {currentTargetLabel}</span>
              </div>
            </div>
          </div>

          <div className={styles.quickActions}>
            {presetQuestions.map((preset) => (
              <button
                key={preset}
                type="button"
                className={styles.quickActionBtn}
                onClick={() => void sendQuestion(preset)}
              >
                {preset}
              </button>
            ))}
          </div>
        </section>

        <aside className={styles.sidebarStream}>
          <div className={styles.streamHeader}>
            <div className={styles.streamStatus}>
              <div className={styles.livePulse} />
              <span>ACTIVE MENTOR STREAM</span>
            </div>
            <p>Real-time graph grounded guidance</p>
          </div>

          <div className={styles.messagesScroll}>
            {mentor.data.mentor.messages.length === 0 ? (
              <div className={styles.emptyState}>
                <div className={styles.emptyIcon}>AI</div>
                <p>Establishing neural uplink. Ask a question to begin synthesis.</p>
              </div>
            ) : null}

            {mentor.data.mentor.messages.map((message, index) => (
              <div
                key={message.id || index}
                className={message.role === "assistant" ? styles.assistantCard : styles.userCard}
              >
                <div className={styles.msgHeader}>
                  <span className={styles.roleLabel}>{message.role.toUpperCase()}</span>
                  <span className={styles.msgTime}>{message.timestamp}</span>
                </div>
                <div className={styles.msgContent}>{message.content}</div>
              </div>
            ))}

            {sending ? <div className={styles.typingIndicator}>Synthesizing graph response...</div> : null}
          </div>

          <div className={styles.inputArea}>
            <form onSubmit={handleSubmit} className={styles.streamForm}>
              <textarea
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="Ask about your next move, target role, or market outlook..."
                rows={1}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void handleSubmit(event as unknown as FormEvent);
                  }
                }}
              />
              <button type="submit" disabled={sending} className={styles.sendBtn}>
                <SendHorizonal size={18} />
              </button>
            </form>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
