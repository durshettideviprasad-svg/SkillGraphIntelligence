import { runUserQuery, executeUserWrite } from "@/lib/db";
import type { StreakData } from "@/types/domain";

/**
 * Timezone-aware streak service.
 * Stores all timestamps in UTC. Compares using user's timezone from profile.
 * A day counts ONLY if ≥1 task is completed.
 */

function getUserLocalDate(utcTimestamp: number, timezone: string): string {
  try {
    return new Date(utcTimestamp).toLocaleDateString("en-CA", { timeZone: timezone });
  } catch {
    return new Date(utcTimestamp).toLocaleDateString("en-CA", { timeZone: "UTC" });
  }
}

function getTodayInTimezone(timezone: string): string {
  try {
    return new Date().toLocaleDateString("en-CA", { timeZone: timezone });
  } catch {
    return new Date().toLocaleDateString("en-CA", { timeZone: "UTC" });
  }
}

function getYesterdayInTimezone(timezone: string): string {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  try {
    return yesterday.toLocaleDateString("en-CA", { timeZone: timezone });
  } catch {
    return yesterday.toLocaleDateString("en-CA", { timeZone: "UTC" });
  }
}

export async function getStreakData(userId: string): Promise<StreakData> {
  const rows = await runUserQuery<{
    streak: number;
    longestStreak: number;
    lastActivityAt: number | null;
    tasksCompletedToday: number;
    streakFreezes: number;
    timezone: string;
  }>(
    userId,
    `
    MATCH (u:User {id: $userId})
    RETURN
      coalesce(u.streak, 0) AS streak,
      coalesce(u.longestStreak, 0) AS longestStreak,
      u.lastActivityAt AS lastActivityAt,
      coalesce(u.tasksCompletedToday, 0) AS tasksCompletedToday,
      coalesce(u.streakFreezes, 0) AS streakFreezes,
      coalesce(u.timezone, 'UTC') AS timezone
    `
  );

  const r = rows[0];
  if (!r) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      lastActivityAt: null,
      tasksCompletedToday: 0,
      streakFreezes: 0,
      timezone: "UTC",
      isActiveToday: false
    };
  }

  const today = getTodayInTimezone(r.timezone);
  const lastDay = r.lastActivityAt
    ? getUserLocalDate(r.lastActivityAt, r.timezone)
    : null;

  return {
    currentStreak: r.streak,
    longestStreak: Math.max(r.longestStreak, r.streak),
    lastActivityAt: r.lastActivityAt,
    tasksCompletedToday: r.tasksCompletedToday,
    streakFreezes: r.streakFreezes,
    timezone: r.timezone,
    isActiveToday: lastDay === today && r.tasksCompletedToday > 0
  };
}

/**
 * Check and reset daily counters.
 * Call this at session start (e.g., first API request of the day).
 * - If last activity was yesterday: keep streak, reset daily count
 * - If last activity was >1 day ago: break streak (unless freeze available)
 * - If last activity was today: do nothing
 */
export async function checkAndResetDaily(userId: string): Promise<void> {
  const rows = await runUserQuery<{
    lastActivityAt: number | null;
    timezone: string;
    streak: number;
    streakFreezes: number;
  }>(
    userId,
    `
    MATCH (u:User {id: $userId})
    RETURN
      u.lastActivityAt AS lastActivityAt,
      coalesce(u.timezone, 'UTC') AS timezone,
      coalesce(u.streak, 0) AS streak,
      coalesce(u.streakFreezes, 0) AS streakFreezes
    `
  );

  const r = rows[0];
  if (!r || !r.lastActivityAt) return;

  const timezone = r.timezone;
  const today = getTodayInTimezone(timezone);
  const yesterday = getYesterdayInTimezone(timezone);
  const lastDay = getUserLocalDate(r.lastActivityAt, timezone);

  if (lastDay === today) {
    // Same day — do nothing
    return;
  }

  if (lastDay === yesterday) {
    // Yesterday — reset daily count, keep streak
    await executeUserWrite(
      userId,
      `
      MATCH (u:User {id: $userId})
      SET u.tasksCompletedToday = 0
      `
    );
  } else {
    // More than 1 day gap — break streak unless freeze
    if (r.streakFreezes > 0) {
      // Use a freeze
      await executeUserWrite(
        userId,
        `
        MATCH (u:User {id: $userId})
        SET u.tasksCompletedToday = 0,
            u.streakFreezes = u.streakFreezes - 1
        `
      );
    } else {
      // Break streak
      await executeUserWrite(
        userId,
        `
        MATCH (u:User {id: $userId})
        SET u.longestStreak = CASE
              WHEN coalesce(u.streak, 0) > coalesce(u.longestStreak, 0)
              THEN u.streak ELSE coalesce(u.longestStreak, 0) END,
            u.streak = 0,
            u.tasksCompletedToday = 0
        `
      );
    }
  }
}

/**
 * Use a streak freeze to preserve streak on a missed day.
 */
export async function useStreakFreeze(userId: string): Promise<boolean> {
  const rows = await runUserQuery<{ freezes: number }>(
    userId,
    `
    MATCH (u:User {id: $userId})
    RETURN coalesce(u.streakFreezes, 0) AS freezes
    `
  );

  if (!rows[0] || rows[0].freezes <= 0) return false;

  await executeUserWrite(
    userId,
    `
    MATCH (u:User {id: $userId})
    SET u.streakFreezes = u.streakFreezes - 1
    `
  );

  return true;
}

/**
 * Update user's timezone (called from settings).
 */
export async function setTimezone(userId: string, timezone: string): Promise<void> {
  await executeUserWrite(
    userId,
    `
    MATCH (u:User {id: $userId})
    SET u.timezone = $timezone
    `,
    { timezone }
  );
}
