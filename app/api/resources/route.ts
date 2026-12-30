import { NextRequest, NextResponse } from "next/server";
import { logged } from "@/lib/logger";
import { upstream } from "@/lib/api";
export const dynamic = "force-dynamic";
export function GET(req: NextRequest) {
  return logged(req, async (id) => NextResponse.json(await upstream("/resources?" + req.nextUrl.searchParams.toString(), { cache: "no-store", correlationId: id })));
}
