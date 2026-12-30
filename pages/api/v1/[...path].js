import { createApp } from "../../../original-midterm/campus-booking/backend/src/app";
export const config = { api: { bodyParser: false, externalResolver: true } };
let api;
export default function handler(req, res) {
  if (!process.env.DATABASE_URL || !process.env.JWT_SECRET) {
    return res.status(503).json({message:"Booking service is not configured."});
  }
  // Expose only the routes required by the booking application.
  const pathname = new URL(req.url, "http://localhost").pathname;
  const allowed = {
    GET: /^\/api\/v1\/(resources(\/[a-f0-9-]+)?|bookings\/mine|staff\/bookings)$/i,
    POST: /^\/api\/v1\/(auth\/login|bookings)$/,
    PATCH: /^\/api\/v1\/bookings\/[a-f0-9-]+\/status$/i
  };
  if (!allowed[req.method]?.test(pathname)) return res.status(404).json({message:"Unknown endpoint."});
  api ||= createApp();
  return api(req,res);
}
