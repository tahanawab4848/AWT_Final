import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
export async function middleware(request: NextRequest) {
  const supplied = request.headers.get("x-correlation-id");
  const id = supplied && /^[a-zA-Z0-9_.-]{1,100}$/.test(supplied) ? supplied : crypto.randomUUID();
  const headers = new Headers(request.headers); headers.set("x-correlation-id", id);
  const path = request.nextUrl.pathname;
  let response: NextResponse;
  if (path.startsWith("/dashboard") || path.startsWith("/staff")) {
    const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
    if (!token) { const url = new URL("/login", request.url); url.searchParams.set("callbackUrl", path + request.nextUrl.search); response = NextResponse.redirect(url); }
    else if (path.startsWith("/staff") && token.role !== "staff") response = NextResponse.redirect(new URL("/dashboard", request.url));
    else if (path.startsWith("/dashboard") && token.role !== "student") response = NextResponse.redirect(new URL("/staff", request.url));
    else response = NextResponse.next({ request: { headers } });
  } else response = NextResponse.next({ request: { headers } });
  response.headers.set("x-correlation-id", id);
  return response;
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
