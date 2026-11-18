import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { suspiciousApp } from './suspicious-app';

@Injectable()
export class ReportsService {
    constructor(private prisma: PrismaService) {}

    async getReport(examId: string, user: AuthUser) {
        const exam = await this.prisma.exam.findUnique({
            where: { id: examId },
            include: {
                configuration: true,
                class: { select: { students: { where: { id: user.id }, select: { id: true } } } },
                sessions: {
                    where: { student: { role: 'STUDENT' } },
                    orderBy: [{ student: { name: 'asc' } }, { start_time: 'asc' }],
                    include: {
                        student: { select: { id: true, name: true, email: true } },
                        logs: { select: { type: true, detail: true } },
                    },
                },
            },
        });

        if (!exam) {
            throw new NotFoundException('Examen introuvable');
        }

        if (exam.class.students.length === 0) {
            throw new ForbiddenException('Vous n\'avez pas accès à cet examen');
        }

        return {
            exam_id: exam.id,
            name: exam.name,
            sessions: exam.sessions.map((session) => {
                const apps = session.logs
                    .map((log) => suspiciousApp(log.type, log.detail, exam.configuration?.allowed_apps))
                    .filter((app) => app !== null);

                return {
                    session_id: session.id,
                    student: session.student,
                    status: session.status,
                    start_time: session.start_time,
                    end_time: session.end_time,
                    summary: {
                        events: session.logs.length,
                        blocked_site_attempts: session.logs.filter((log) => log.type === 'blocked_site_attempt').length,
                        suspicious_apps: [...new Set(apps)],
                    },
                };
            }),
        };
    }

    async getSessionLogs(sessionId: string, user: AuthUser) {
        const session = await this.prisma.examSession.findUnique({
            where: { id: sessionId },
            include: {
                student: { select: { id: true, name: true, email: true } },
                logs: { orderBy: { timestamp: 'asc' }, select: { timestamp: true, type: true, detail: true } },
                exam: {
                    select: {
                        configuration: { select: { allowed_apps: true } },
                        class: { select: { students: { where: { id: user.id }, select: { id: true } } } },
                    },
                },
            },
        });

        if (!session) {
            throw new NotFoundException('Session introuvable');
        }

        if (session.exam.class.students.length === 0) {
            throw new ForbiddenException('Vous n\'avez pas accès à cette session');
        }

        return {
            session_id: session.id,
            student: session.student,
            status: session.status,
            start_time: session.start_time,
            end_time: session.end_time,
            events: session.logs.map((log) => ({
                ...log,
                suspicious:
                    log.type === 'blocked_site_attempt' ||
                    suspiciousApp(log.type, log.detail, session.exam.configuration?.allowed_apps) !== null,
            })),
        };
    }
}
