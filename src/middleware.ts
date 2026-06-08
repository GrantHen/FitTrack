import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

// Edge-safe auth gate. Verifies the session cookie (jose works on the edge;
// Prisma/bcrypt do not). Page requests without a valid session are redirected
// to /login. API requests are left to enforce auth themselves (returning 401),
// so the client can handle them gracefully.
const PUBLIC_PATHS = ["/login", "/signup"];

async function isValid(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    const secret = new TextEncoder().encode(process.env.AUTH_SECRET);
    await jwtVerify(token, secret);
    return true;
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Skip API, Next internals, and static assets entirely.
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname === "/manifest.json" ||
    pathname === "/sw.js" ||
    pathname.startsWith("/icons") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const authed = await isValid(req.cookies.get("fittrack_session")?.value);

  if (PUBLIC_PATHS.includes(pathname)) {
    // Already logged in? Bounce away from the login page.
    if (authed) return NextResponse.redirect(new URL("/", req.url));
    return NextResponse.next();
  }

  if (!authed) {
    const url = new URL("/login", req.url);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
