import neo4j, { type Driver, type ManagedTransaction, type SessionMode } from "neo4j-driver";

const requiredEnv = ["NEO4J_URI", "NEO4J_USERNAME", "NEO4J_PASSWORD", "NEO4J_DATABASE"] as const;

type RequiredEnvKey = (typeof requiredEnv)[number];

function getEnv(key: RequiredEnvKey): string {
  const value = process.env[key];

  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value;
}

function resolveConnectionUri(rawUri: string): string {
  if (rawUri.startsWith("neo4j://")) {
    const candidate = rawUri.replace("neo4j://", "bolt://");

    if (
      candidate.startsWith("bolt://localhost") ||
      candidate.startsWith("bolt://127.0.0.1") ||
      candidate.startsWith("bolt://0.0.0.0")
    ) {
      return candidate;
    }
  }

  return rawUri;
}

declare global {
  // eslint-disable-next-line no-var
  var __neo4jDriver__: Driver | undefined;
}

export function isNeo4jConfigured(): boolean {
  return requiredEnv.every((key) => Boolean(process.env[key]));
}

/**
 * Returns a singleton Neo4j driver with production-grade pooling and retry config.
 */
export function getDriver(): Driver {
  if (global.__neo4jDriver__) {
    return global.__neo4jDriver__;
  }

  if (!isNeo4jConfigured()) {
    throw new Error("Neo4j is not configured. Populate the variables in .env.local first.");
  }

  global.__neo4jDriver__ = neo4j.driver(
    resolveConnectionUri(getEnv("NEO4J_URI")),
    neo4j.auth.basic(getEnv("NEO4J_USERNAME"), getEnv("NEO4J_PASSWORD")),
    {
      maxConnectionPoolSize: 50,
      connectionAcquisitionTimeout: 30000,
      maxTransactionRetryTime: 15000,
      disableLosslessIntegers: true,
      logging: {
        level: "warn",
        logger: (level, message) => console.log(`[neo4j/${level}] ${message}`)
      }
    }
  );

  return global.__neo4jDriver__;
}

/**
 * Basic parameterized query. All params are injected via Neo4j driver — NEVER interpolate user input.
 */
export async function runQuery<T = Record<string, unknown>>(
  cypher: string,
  params: Record<string, unknown> = {},
  accessMode: SessionMode = neo4j.session.READ
): Promise<T[]> {
  const session = getDriver().session({
    database: getEnv("NEO4J_DATABASE"),
    defaultAccessMode: accessMode
  });

  try {
    const result = await session.run(cypher, params);
    return result.records.map((record) => record.toObject() as T);
  } finally {
    await session.close();
  }
}

export async function executeWrite(cypher: string, params: Record<string, unknown> = {}) {
  await runQuery(cypher, params, neo4j.session.WRITE);
}

/**
 * Explicit transaction for atomic multi-step writes.
 * Ensures all-or-nothing semantics (e.g., task completion + XP + unlock).
 */
export async function runTransaction<T>(
  work: (tx: ManagedTransaction) => Promise<T>
): Promise<T> {
  const session = getDriver().session({
    database: getEnv("NEO4J_DATABASE"),
    defaultAccessMode: neo4j.session.WRITE
  });

  try {
    return await session.executeWrite(work);
  } finally {
    await session.close();
  }
}

/**
 * Read transaction for consistent reads across multiple queries.
 */
export async function runReadTransaction<T>(
  work: (tx: ManagedTransaction) => Promise<T>
): Promise<T> {
  const session = getDriver().session({
    database: getEnv("NEO4J_DATABASE"),
    defaultAccessMode: neo4j.session.READ
  });

  try {
    return await session.executeRead(work);
  } finally {
    await session.close();
  }
}

export async function verifyConnection() {
  const driver = getDriver();
  await driver.verifyConnectivity();

  const info = await runQuery<{ name: string; address: string }>(
    "CALL dbms.components() YIELD name RETURN name, $address AS address LIMIT 1",
    {
      address: getEnv("NEO4J_URI")
    }
  );

  return {
    ok: true,
    name: info[0]?.name ?? "Neo4j",
    address: info[0]?.address ?? resolveConnectionUri(getEnv("NEO4J_URI"))
  };
}
