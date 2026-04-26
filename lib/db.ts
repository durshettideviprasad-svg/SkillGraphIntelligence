import { runQuery, runTransaction } from "./neo4j";
import neo4j, { ManagedTransaction } from "neo4j-driver";

/**
 * Scoped query layer to ensure all queries are executed within a user's context.
 * Prevents cross-user data leakage by enforcing userId parameter injection.
 * 
 * SECURITY: All params are passed through Neo4j driver parameterization.
 * NEVER interpolate user input into Cypher strings.
 */

export async function runUserQuery<T = Record<string, unknown>>(
  userId: string,
  cypher: string,
  params: Record<string, unknown> = {}
): Promise<T[]> {
  if (!userId) {
    throw new Error("Authentication Error: userId is required for scoped queries.");
  }

  // Automatically inject userId into params to enforce scoping by convention
  return runQuery<T>(cypher, { ...params, userId }, neo4j.session.READ);
}

export async function executeUserWrite(
  userId: string,
  cypher: string,
  params: Record<string, unknown> = {}
): Promise<void> {
  if (!userId) {
    throw new Error("Authentication Error: userId is required for scoped writes.");
  }

  await runQuery(cypher, { ...params, userId }, neo4j.session.WRITE);
}

/**
 * Write operation that returns data. Used for atomic operations like task completion
 * where we need the result (new XP, unlocked tasks, etc).
 */
export async function executeUserWriteReturning<T = Record<string, unknown>>(
  userId: string,
  cypher: string,
  params: Record<string, unknown> = {}
): Promise<T[]> {
  if (!userId) {
    throw new Error("Authentication Error: userId is required for scoped writes.");
  }

  return runQuery<T>(cypher, { ...params, userId }, neo4j.session.WRITE);
}

/**
 * Explicit transaction for multi-step atomic operations.
 * All steps succeed or all roll back.
 * 
 * Usage:
 *   await runUserTransaction(userId, async (tx) => {
 *     await tx.run("MATCH ...", { userId });
 *     await tx.run("SET ...", { userId });
 *   });
 */
export async function runUserTransaction<T>(
  userId: string,
  work: (tx: ManagedTransaction) => Promise<T>
): Promise<T> {
  if (!userId) {
    throw new Error("Authentication Error: userId is required for scoped transactions.");
  }

  return runTransaction(work);
}

/**
 * System-level query for admin/infrastructure operations.
 * Clearly separated from user-scoped queries to prevent accidental misuse.
 * Only use for: schema migrations, system health, seed scripts.
 */
export async function runSystemQuery<T = Record<string, unknown>>(
  cypher: string,
  params: Record<string, unknown> = {}
): Promise<T[]> {
  return runQuery<T>(cypher, params, neo4j.session.READ);
}

export async function executeSystemWrite(
  cypher: string,
  params: Record<string, unknown> = {}
): Promise<void> {
  await runQuery(cypher, params, neo4j.session.WRITE);
}

/**
 * Ensures a user node exists in the graph.
 * Called during the NextAuth login callback.
 */
export async function syncUserNode(userId: string, profile: { name?: string | null; email?: string | null }) {
  const cypher = `
    MERGE (u:User {id: $userId})
    ON CREATE SET 
      u.createdAt = timestamp(),
      u.name = $name,
      u.email = $email,
      u.xp = 0,
      u.streak = 0,
      u.tasksCompletedToday = 0,
      u.role = 'user',
      u.timezone = 'UTC'
    ON MATCH SET
      u.lastLogin = timestamp(),
      u.name = coalesce($name, u.name),
      u.email = coalesce($email, u.email)
    RETURN u
  `;

  // System-level sync — not user-scoped since user may not exist yet
  await runQuery(cypher, {
    userId,
    name: profile.name ?? "Anonymous User",
    email: profile.email ?? null
  }, neo4j.session.WRITE);
}
