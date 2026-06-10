import { NextRequest, NextResponse } from "next/server";
import { authenticate, makeSessionToken } from "@/lib/auth";

const COOKIE = "fittrack_session";
const sessionDays = Number(process.env.SESSION_DAYS ?? 30);
const cookieSecure = process.env.COOKIE_SECURE === "true";

export async function POST(req: NextRequest) {
  console.log("[login] POST received");

  let body: { email?: string; password?: string } = {};
  try {
    body = await req.json();
  } catch {
    console.log("[login] Failed to parse JSON body");
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { email, password } = body;
  console.log("[login] Attempting login for:", email);

  if (!email || !password) {
    return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
  }

  let user;
  try {
    user = await authenticate(email, password);
  } catch (e) {
    console.error("[login] authenticate() threw:", e);
    return NextResponse.json({ error: "Database error during authentication" }, { status: 500 });
  }

  if (!user) {
    console.log("[login] Invalid credentials for:", email);
    return NextResponse.json({ error: "Invalid email or password" }, { status: 400 });
  }

  console.log("[login] Authenticated user:", user.id);

  let token: string;
  try {
    token = await makeSessionToken(user.id);
  } catch (e) {
    console.error("[login] makeSessionToken() threw:", e);
    return NextResponse.json({ error: "Failed to create session token" }, { status: 500 });
  }

  console.log("[login] Token created, setting cookie");

  const res = NextResponse.json({ id: user.id, email: user.email, name: user.name });
  res.cookies.set(COOKIE, token, {
    httpOnly: true,
    secure: cookieSecure,
    sameSite: "lax",
    path: "/",
    maxAge: sessionDays * 24 * 60 * 60,
  });

  console.log("[login] Success, returning response with cookie");
  return res;
}
