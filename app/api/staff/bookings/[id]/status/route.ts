import { NextRequest, NextResponse } from "next/server";
import { logged } from "@/lib/logger";
import { upstream } from "@/lib/api";
import { requireToken } from "@/lib/session";
export function PATCH(req: NextRequest, { params }: { params: { id: string } }) { return logged(req, async (id) => {
  const token = await requireToken(req, "staff");
  const body = await req.json().catch(() => null);
  if (!body || !["APPROVED", "REJECTED", "CANCELLED"].includes(body.status)) return NextResponse.json({ message: "Invalid status." }, { status: 422 });
  return NextResponse.json(await upstream("/bookings/" + encodeURIComponent(params.id) + "/status", { token, correlationId: id, method: "PATCH", body: JSON.stringify(body) }));
}); }
