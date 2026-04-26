import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

/**
 * Zod Schemas for API Validation
 */
export const TaskCompletionSchema = z.object({
  taskId: z.string().uuid().or(z.string().min(5)),
  status: z.enum(["completed", "active", "locked", "in_progress"])
});

export const TaskStartSchema = z.object({
  taskId: z.string().uuid().or(z.string().min(5))
});

export const ResumeCommitSchema = z.object({
  uploadId: z.string().uuid(),
  selectedSkillIds: z.array(z.string()).optional(),
  confidenceThreshold: z.number().min(0).max(1).default(0.8)
});

export const UserUpdateSchema = z.object({
  name: z.string().optional(),
  role: z.string().optional(),
  tagline: z.string().optional(),
  timezone: z.string().optional()
});

export const PersonalizationEventSchema = z.object({
  nodeId: z.string().min(1),
  action: z.enum(["view", "click", "expand", "hover"]),
  durationMs: z.number().optional()
});

/**
 * Per-User Rate Limiting (in-memory, upgrade to Redis for production cluster)
 * Uses token bucket algorithm keyed on userId + route.
 */
const rateLimitStore = new Map<string, { tokens: number; lastRefill: number }>();

const RATE_LIMIT_CONFIG = {
  maxTokens: 60,       // Max requests per window
  refillRate: 1,        // Tokens per second
  windowMs: 60_000      // 1 minute window
};

function checkRateLimit(userId: string, route: string): boolean {
  const key = `${userId}:${route}`;
  const now = Date.now();
  const bucket = rateLimitStore.get(key);

  if (!bucket) {
    rateLimitStore.set(key, { tokens: RATE_LIMIT_CONFIG.maxTokens - 1, lastRefill: now });
    return true;
  }

  // Refill tokens based on elapsed time
  const elapsed = now - bucket.lastRefill;
  const refill = Math.floor(elapsed / 1000) * RATE_LIMIT_CONFIG.refillRate;
  bucket.tokens = Math.min(RATE_LIMIT_CONFIG.maxTokens, bucket.tokens + refill);
  bucket.lastRefill = now;

  if (bucket.tokens <= 0) {
    return false;
  }

  bucket.tokens--;
  return true;
}

// Clean up stale entries periodically (prevent memory leak)
setInterval(() => {
  const cutoff = Date.now() - RATE_LIMIT_CONFIG.windowMs * 10;
  for (const [key, value] of rateLimitStore.entries()) {
    if (value.lastRefill < cutoff) {
      rateLimitStore.delete(key);
    }
  }
}, 300_000); // Every 5 minutes

export type UserRole = "user" | "recruiter" | "admin";

/**
 * Higher-Order Function for API Authentication, Rate Limiting, and Validation
 */
export function withAuth(
  handler: (req: NextRequest, session: any, body?: any) => Promise<NextResponse>,
  schema?: z.ZodSchema
) {
  return async (req: NextRequest) => {
    try {
      const session = await getServerSession(authOptions);
      if (!session?.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const userId = (session.user as any).id;

      // Per-user rate limiting
      const route = req.nextUrl.pathname;
      if (!checkRateLimit(userId, route)) {
        return NextResponse.json(
          { error: "Too many requests. Please slow down." },
          { status: 429, headers: { "Retry-After": "60" } }
        );
      }

      let body;

      if (schema) {
        body = await req.json();
        const result = schema.safeParse(body);
        if (!result.success) {
          return NextResponse.json({ error: "Invalid Request Payload", details: result.error.format() }, { status: 400 });
        }
        body = result.data;
      }

      return await handler(req, { ...session.user, id: userId }, body);
    } catch (error) {
      console.error("API Error:", error);
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Internal Server Error" },
        { status: 500 }
      );
    }
  };
}

/**
 * Role-based route protection.
 * Usage: export const GET = withRole(handler, "admin");
 */
export function withRole(
  handler: (req: NextRequest, session: any, body?: any) => Promise<NextResponse>,
  requiredRole: UserRole,
  schema?: z.ZodSchema
) {
  return withAuth(async (req, session, body) => {
    const userRole = session.role ?? "user";
    const roleHierarchy: Record<UserRole, number> = { user: 0, recruiter: 1, admin: 2 };

    if (roleHierarchy[userRole as UserRole] < roleHierarchy[requiredRole]) {
      return NextResponse.json(
        { error: "Forbidden: Insufficient permissions" },
        { status: 403 }
      );
    }

    return handler(req, session, body);
  }, schema);
}
