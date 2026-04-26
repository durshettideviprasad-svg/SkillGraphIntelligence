"use client";

import { useEffect, useState } from "react";
import { X, CheckCircle2, Circle, Lock, Clock, Zap, ArrowRight, Play } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import type { TaskDetail } from "@/types/domain";
import styles from "./TaskDetailPanel.module.css";

interface TaskDetailPanelProps {
  taskId: string | null;
  onClose: () => void;
  onComplete: (taskId: string) => void;
  onStart: (taskId: string) => void;
}

export function TaskDetailPanel({ taskId, onClose, onComplete, onStart }: TaskDetailPanelProps) {
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!taskId) {
      setTask(null);
      return;
    }

    setLoading(true);
    fetch(`/api/tasks?detail=${taskId}`, { credentials: "include" })
      .then(res => res.json())
      .then(data => setTask(data.task ?? null))
      .catch(() => setTask(null))
      .finally(() => setLoading(false));
  }, [taskId]);

  if (!taskId) return null;

  const statusClass = task?.status === "completed" ? styles.statusCompleted
    : task?.status === "in_progress" ? styles.statusInProgress
    : task?.status === "active" ? styles.statusActive
    : styles.statusLocked;

  const statusLabel = task?.status === "completed" ? "Completed"
    : task?.status === "in_progress" ? "In Progress"
    : task?.status === "active" ? "Active"
    : "Locked";

  const priorityClass = task?.priority === "high" ? styles.priorityHigh
    : task?.priority === "low" ? styles.priorityLow
    : styles.priorityMedium;

  return (
    <AnimatePresence>
      {taskId && (
        <>
          <motion.div
            className={styles.overlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            className={styles.panel}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
          >
            <div className={styles.header}>
              <div>
                <h2>{loading ? "Loading..." : task?.title ?? "Task Not Found"}</h2>
                {task && (
                  <span className={`${styles.statusBadge} ${statusClass}`}>
                    {statusLabel}
                  </span>
                )}
              </div>
              <button className={styles.closeBtn} onClick={onClose}>
                <X size={16} />
              </button>
            </div>

            {task && (
              <>
                <div className={styles.body}>
                  <p className={styles.description}>{task.description}</p>

                  <div className={styles.metaGrid}>
                    <div className={styles.metaItem}>
                      <span>XP Reward</span>
                      <strong>+{task.xpReward}</strong>
                    </div>
                    <div className={styles.metaItem}>
                      <span>Duration</span>
                      <strong>{task.duration}m</strong>
                    </div>
                    <div className={styles.metaItem}>
                      <span>Priority</span>
                      <strong className={priorityClass}>
                        {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
                      </strong>
                    </div>
                    <div className={styles.metaItem}>
                      <span>Skill</span>
                      <strong>{task.skillName}</strong>
                    </div>
                  </div>

                  {task.dependencies.length > 0 && (
                    <div className={styles.section}>
                      <h3>Dependencies</h3>
                      <div className={styles.depList}>
                        {task.dependencies.map(dep => (
                          <div
                            key={dep.id}
                            className={`${styles.depItem} ${dep.isCompleted ? styles.completed : styles.pending}`}
                          >
                            {dep.isCompleted ? <CheckCircle2 size={14} /> : <Circle size={14} />}
                            {dep.title}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {task.unlocksTaskIds.length > 0 && (
                    <div className={styles.section}>
                      <h3>Unlocks</h3>
                      <div className={styles.unlocksList}>
                        {task.unlocksTaskIds.map(id => (
                          <span key={id} className={styles.unlockTag}>
                            <ArrowRight size={10} /> {id}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className={styles.actions}>
                  {task.status === "active" && (
                    <button className={styles.startBtn} onClick={() => onStart(task.id)}>
                      <Play size={14} /> Start Task
                    </button>
                  )}
                  {task.status === "in_progress" && (
                    <button className={styles.completeBtn} onClick={() => onComplete(task.id)}>
                      <Zap size={14} /> Complete Task
                    </button>
                  )}
                  {task.status === "active" && (
                    <button className={styles.completeBtn} onClick={() => onComplete(task.id)}>
                      <CheckCircle2 size={14} /> Complete
                    </button>
                  )}
                  {task.status === "locked" && (
                    <button className={styles.disabledBtn} disabled>
                      <Lock size={14} /> Complete Dependencies First
                    </button>
                  )}
                  {task.status === "completed" && (
                    <button className={styles.disabledBtn} disabled>
                      <CheckCircle2 size={14} /> Already Completed
                    </button>
                  )}
                </div>
              </>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
