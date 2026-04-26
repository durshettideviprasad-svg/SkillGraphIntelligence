import { NextResponse } from "next/server";
import { getSystemHealth } from "@/services/user.service";

export async function GET() {
  try {
    const health = await getSystemHealth();
    return NextResponse.json({ health });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to verify system health."
      },
      { status: 500 }
    );
  }
}
