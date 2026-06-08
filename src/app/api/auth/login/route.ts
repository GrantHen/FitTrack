import { NextRequest } from "next/server";
import { handler, badRequest } from "@/lib/api";
import { authenticate, createSession } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const { email, password } = body ?? {};
  if (!email || !password) return badRequest("Email and password are required");

  const user = await authenticate(email, password);
  if (!user) {
    return Response.json({ error: "Invalid credentials" }, { status: 401 });
  }
  return handler(async () => {
    await createSession(user.id);
    return { id: user.id, email: user.email, name: user.name };
  });
}
