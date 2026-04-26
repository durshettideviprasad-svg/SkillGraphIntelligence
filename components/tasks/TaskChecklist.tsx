"use client";

import { CheckCircle2, Circle, Clock, Lock, Play, Zap, ArrowUpRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import clsx from "clsx";
import styles from "./TaskChecklist.module.css";

interface Task {
  id: string;
  title: string;
  description: string;
  status: "completed" | "active" | "locked" | "recommended" | "in_progress";
  xpReward: number;
  duration?: number;
  priority?: "high" | "medium" | "low";
}

interface TaskChecklistProps {
  tasks: Task[];
  onComplete?: (taskId: string) => void;
  onStart?: (taskId: string) => void;
  onSelect?: (taskId: string) => void;
  recommendedTaskId?: string;
}

export function TaskChecklist({ tasks, onComplete, onStart, onSelect, recommendedTaskId }: TaskChecklistProps) {
  return (
    <div className={styles.container}>
      <AnimatePresence mode="popLayout">
        {tasks.map((task) => {
          const isCompleted = task.status === "completed";
          const isLocked = task.status === "locked";
          const isActive = task.status === "active" || task.status === "recommended";
          const isInProgress = task.status === "in_progress";
          const isRecommended = task.id === recommendedTaskId || task.status === "recommended";

          return (
            <motion.div
              key={task.id}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={clsx(
                styles.taskItem,
                isCompleted && styles.completed,
                isLocked && styles.locked,
                isActive && styles.active,
                isInProgress && styles.inProgress,
                isRecommended && styles.recommended
              )}
              onClick={() => onSelect?.(task.id)}
            >
              <div className={styles.iconColumn}>
                {isCompleted ? (
                  <CheckCircle2 color="#31E368" size={20} />
                ) : isInProgress ? (
                  <Play size={20} color="#FFB547" />
                ) : isLocked ? (
                  <Lock size={20} color="rgba(168, 176, 204, 0.4)" />
                ) : (
                  <Circle size={20} className={styles.pulseIcon} />
                )}
              </div>

              <div className={styles.contentColumn}>
                <div className={styles.titleRow}>
                  <h3>{task.title}</h3>
                  {isRecommended && (
                    <span className={styles.recommendedBadge}>
                      <Zap size={10} /> AI Pick
                    </span>
                  )}
                  {task.priority === "high" && (
                    <span className={styles.priorityBadge}>
                      <ArrowUpRight size={10} /> High
                    </span>
                  )}
                </div>
                <p>{task.description}</p>

                <div className={styles.meta}>
                  <span className={styles.xp}>+{task.xpReward} XP</span>
                  <span className={styles.duration}>
                    <Clock size={12} /> {task.duration ?? 15}m
                  </span>
                  {isLocked && (
                    <span className={styles.advisory}>
                      Advisory: Complete dependencies first
                    </span>
                  )}
                  {isInProgress && (
                    <span className={styles.progressLabel}>In Progress…</span>
                  )}
                </div>
              </div>

              <div className={styles.actionColumn}>
                {isInProgress && (
                  <button
                    className={styles.completeButton}
                    onClick={(e) => {
                      e.stopPropagation();
                      onComplete?.(task.id);
                    }}
                  >
                    Complete
                  </button>
                )}
                {isActive && !isInProgress && (
                  <>
                    <button
                      className={styles.startButton}
                      onClick={(e) => {
                        e.stopPropagation();
                        onStart?.(task.id);
                      }}
                    >
                      Start
                    </button>
                    <button
                      className={styles.completeButton}
                      onClick={(e) => {
                        e.stopPropagation();
                        onComplete?.(task.id);
                      }}
                    >
                      Done
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}