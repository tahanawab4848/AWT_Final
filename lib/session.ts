import { getToken } from "next-auth/jwt";
import type { NextRequest } from "next/server";
import { ApiError } from "./api";
import type { Role } from "./types";
export async function requireToken(req: NextRequest, role: Role) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.accessToken) throw new ApiError(401, "Sign in to continue.");
  if (token.role !== role) throw new ApiError(403, "You do not have permission to access this area.");
  return token.accessToken;
}
