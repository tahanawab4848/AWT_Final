import { NextRequest, NextResponse } from "next/server";
import { logged } from "@/lib/logger";
import { upstream } from "@/lib/api";
import { requireToken } from "@/lib/session";
export const dynamic = "force-dynamic";
export function GET(req: NextRequest) { return logged(req, async (id) => {
  const token = await requireToken(req, "student");
  return NextResponse.json(await upstream("/bookings/mine", { token, correlationId: id, cache: "no-store" }));
}); }
export function POST(req: NextRequest) { return logged(req, async (id) => {
  const token = await requireToken(req, "student");
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ message: "Invalid JSON input." }, { status: 422 });
  return NextResponse.json(await upstream("/bookings", { token, correlationId: id, method: "POST", body: JSON.stringify(body), cache: "no-store" }), { status: 201 });
}); }
