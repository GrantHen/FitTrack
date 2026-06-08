import { handler } from "@/lib/api";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  return handler(async () => {
    const uid = await requireUserId();
    const user = await prisma.user.findUnique({
      where: { id: uid },
      select: { id: true, email: true, name: true },
    });
    return user;
  });
}
