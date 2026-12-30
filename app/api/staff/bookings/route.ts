import { NextRequest, NextResponse } from "next/server";
import { logged } from "@/lib/logger";
import { upstream } from "@/lib/api";
import { requireToken } from "@/lib/session";
export const dynamic = "force-dynamic";
export function GET(req: NextRequest) { return logged(req, async (id) => {
  const token = await requireToken(req, "staff");
  return NextResponse.json(await upstream("/staff/bookings?limit=100", { token, correlationId: id, cache: "no-store" }));
}); }
