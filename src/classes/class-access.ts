import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';

export const memberSelect = (userId: string) => ({
  where: { id: userId },
  select: { id: true },
});

export function assertMember(
  target: { students: unknown[] } | null,
  message: string,
) {
  if (!target || target.students.length === 0) {
    throw new ForbiddenException(message);
  }
}

export async function assertClassMember(
  prisma: PrismaService,
  classId: string,
  userId: string,
) {
  const membership = await prisma.class.findFirst({
    where: { id: classId, students: { some: { id: userId } } },
  });

  if (!membership) {
    throw new ForbiddenException("Vous n'avez pas accès à cette classe");
  }
}
