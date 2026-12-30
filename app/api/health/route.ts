import { NextRequest, NextResponse } from "next/server";
import { logged } from "@/lib/logger";
import { apiBase } from "@/lib/api";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export function GET(req: NextRequest) {
  return logged(req, async (id) => {
    let up = false;
    try {
      const result = await fetch(apiBase() + "/resources?page=1&limit=1", { cache: "no-store", headers: { "x-correlation-id": id }, signal: AbortSignal.timeout(3500) });
      up = result.ok;
    } catch { up = false; }
    return NextResponse.json({ status: up ? "healthy" : "unhealthy", uptime: Math.floor(process.uptime()), timestamp: new Date().toISOString(), dependencies: { api: up ? "up" : "down" } }, { status: up ? 200 : 503 });
  });
}
