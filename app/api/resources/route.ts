import { NextRequest, NextResponse } from "next/server";
import { logged } from "@/lib/logger";
import { rooms } from "@/lib/directory";
export const dynamic = "force-dynamic";
export function GET(req: NextRequest) {
  return logged(req, async id => {
    const params = req.nextUrl.searchParams;
    const page = Math.max(1, parseInt(params.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(params.get("limit") || "6",10) || 6));
    return NextResponse.json(await rooms(page, (params.get("q") || "").slice(0,100), limit, id));
  });
}
