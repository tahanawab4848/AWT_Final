import pino from "pino";
import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "./api";
const logger = pino({ level: process.env.LOG_LEVEL || "info" });
export async function logged(req: NextRequest, handler: (id: string) => Promise<NextResponse>): Promise<NextResponse> {
  const correlationId = req.headers.get("x-correlation-id") || randomUUID();
  const log = logger.child({ correlationId, method: req.method, path: req.nextUrl.pathname });
  const start = Date.now();
  log.info("request started");
  let response: NextResponse;
  try { response = await handler(correlationId); }
  catch (error) {
    const status = error instanceof ApiError ? error.status : 502;
    const message = error instanceof ApiError ? error.message : "Booking API is currently unavailable.";
    log.warn({ status }, "request failed");
    response = NextResponse.json({ message }, { status });
  }
  response.headers.set("x-correlation-id", correlationId);
  log.info({ status: response.status, durationMs: Date.now() - start }, "request completed");
  return response;
}
