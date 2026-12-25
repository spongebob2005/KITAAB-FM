import { NextResponse, type NextRequest } from "next/server";
import { USER_COOKIE, UUID } from "@/lib/session";

/** Gives each browser a private, unguessable id, so a library works without signing up. */
export function proxy(request: NextRequest) {
  if (UUID.test(request.cookies.get(USER_COOKIE)?.value ?? "")) return NextResponse.next();
  const id = crypto.randomUUID();
  request.cookies.set(USER_COOKIE, id);
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set(USER_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: request.nextUrl.protocol === "https:",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });
  return response;
}

export const config = { matcher: ["/((?!_next/|sample/|voices/|favicon|icon).*)"] };
