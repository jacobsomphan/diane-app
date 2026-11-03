import { ForbiddenException, Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ClassesService {
    constructor(private prisma: PrismaService) {}

    async getClasses(user: AuthUser) {
        return this.prisma.class.findMany({
            where: { students: { some: { id: user.id } } },
            orderBy: { name: 'asc' },
        });
    }

    async getExams(classId: string, user: AuthUser) {
        const membership = await this.prisma.class.findFirst({
            where: { id: classId, students: { some: { id: user.id } } },
        });

        if (!membership) {
            throw new ForbiddenException('Vous n\'avez pas accès à cette classe');
        }

        const now = new Date();
        const activeWindow = { start_date: { lte: now }, end_date: { gt: now } };

        return this.prisma.exam.findMany({
            where: {
                class_id: classId,
                ...(user.role === 'STUDENT' ? activeWindow : {}),
            },
            select: {
                id: true,
                name: true,
                start_date: true,
                end_date: true,
                duration_minutes: true,
                allowed_attempts: true,
            },
            orderBy: { name: 'asc' },
        });
    }
}
