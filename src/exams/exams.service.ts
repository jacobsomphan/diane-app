import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ExamsService {
    constructor(private prisma: PrismaService) {}

    async getConfiguration(examId: string, user: AuthUser) {
        const exam = await this.getAccessibleExam(examId, user);
        const { blocked_sites, allowed_apps, server_exception_url } = exam.configuration;

        return {
            exam_id: exam.id,
            duration_minutes: exam.duration_minutes,
            blocked_sites,
            allowed_apps,
            server_exception_url,
        };
    }

    async getAccessibleExam(examId: string, user: AuthUser) {
        const exam = await this.prisma.exam.findUnique({
            where: { id: examId },
            include: {
                configuration: true,
                class: { select: { students: { where: { id: user.id }, select: { id: true } } } },
                sessions: {
                    where: { student_id: user.id },
                    select: { id: true, status: true, expected_end_time: true },
                },
            },
        });

        if (!exam) {
            throw new NotFoundException('Examen introuvable');
        }

        if (exam.class.students.length === 0) {
            throw new ForbiddenException('Vous n\'avez pas accès à cet examen');
        }

        if (user.role === 'STUDENT') {
            const now = new Date();
            if (now < exam.start_date || now >= exam.end_date) {
                throw new ForbiddenException('L\'examen n\'est pas disponible en ce moment');
            }

            const active = exam.sessions.find(
                (x) => x.status === 'IN_PROGRESS' && x.expected_end_time !== null && x.expected_end_time > now,
            );
            const used = exam.sessions.filter((x) => x.status !== 'NOT_STARTED').length;
            if (!active && used >= exam.allowed_attempts) {
                throw new ForbiddenException('Le nombre de tentatives autorisées est atteint');
            }
        }

        if (!exam.configuration) {
            throw new NotFoundException('Aucune configuration pour cet examen');
        }

        return { ...exam, configuration: exam.configuration };
    }
}
