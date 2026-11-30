import { prisma } from "@/lib/prisma";

export async function getToursSeen(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { toursSeen: true } });
  return u?.toursSeen ?? [];
}
