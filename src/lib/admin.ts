// Admin helpers — only grantscotthenderson@gmail.com has admin access.
// All admin API routes call requireAdmin() at the top.

import { getUserId, Unauthorized } from "./auth";
import { prisma } from "./db";

const ADMIN_EMAIL = "grantscotthenderson@gmail.com";

export class Forbidden extends Error {
  constructor() { super("Forbidden"); }
}

export async function requireAdmin(): Promise<string> {
  const uid = await getUserId();
  if (!uid) throw new Unauthorized();

  const user = await prisma.user.findUnique({ where: { id: uid }, select: { email: true } });
  if (user?.email !== ADMIN_EMAIL) throw new Forbidden();

  return uid;
}

export function isAdminEmail(email: string): boolean {
  return email === ADMIN_EMAIL;
}
