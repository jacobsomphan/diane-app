import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { createHash, randomBytes } from 'node:crypto';
import type { AuthUser } from '../auth/auth-user';
import { ExamsService } from '../exams/exams.service';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { LogEventDto } from './dto/create-logs.dto';
import { SessionsGateway } from './sessions.gateway';

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

const LATE_LOGS_DELAY = 60 * 1000;

@Injectable()
export class SessionsService {
    constructor(
        private prisma: PrismaService,
        private examsService: ExamsService,
        private gateway: SessionsGateway,
    ) {}

    async start(examId: string, user: AuthUser) {
        const exam = await this.examsService.getAccessibleExam(examId, user);
        const now = new Date();
        const token = randomBytes(32).toString('hex');
        const session_token = hashToken(token);

        if (user.role === 'STUDENT') {
            const other = await this.prisma.examSession.findFirst({
                where: {
                    student_id: user.id,
                    status: 'IN_PROGRESS',
                    expected_end_time: { gt: now },
                    exam_id: { not: exam.id },
                },
                select: { exam: { select: { name: true } } },
            });

            if (other) {
                throw new ConflictException(`Vous avez déjà un examen en cours : ${other.exam.name}`);
            }
        }

        const open = exam.sessions.find((s) => s.status === 'IN_PROGRESS');

        if (open?.expected_end_time && open.expected_end_time > now) {
            await this.prisma.examSession.update({
                where: { id: open.id },
                data: { session_token, last_heartbeat: now },
            });

            return { sessionId: open.id, sessionToken: token, expected_end_time: open.expected_end_time };
        }

        if (open) {
            await this.prisma.examSession.update({
                where: { id: open.id },
                data: { status: 'COMPLETED', end_time: open.expected_end_time ?? now },
            });
        }

        const durationEnd = new Date(now.getTime() + exam.duration_minutes * 60 * 1000);
        const expected_end_time =
            user.role === 'TEACHER' || durationEnd < exam.end_date ? durationEnd : exam.end_date;

        try {
            const session = await this.prisma.examSession.create({
                data: {
                    exam_id: exam.id,
                    student_id: user.id,
                    status: 'IN_PROGRESS',
                    start_time: now,
                    last_heartbeat: now,
                    expected_end_time,
                    session_token,
                },
            });

            return { sessionId: session.id, sessionToken: token, expected_end_time };
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                throw new ConflictException('Une session est déjà en cours pour cet examen');
            }
            throw error;
        }
    }

    async current(user: AuthUser) {
        const session = await this.prisma.examSession.findFirst({
            where: { student_id: user.id, status: 'IN_PROGRESS', expected_end_time: { gt: new Date() } },
            orderBy: { start_time: 'desc' },
            select: {
                expected_end_time: true,
                exam: { select: { id: true, name: true, class_id: true } },
            },
        });

        return { session };
    }

    async heartbeat(sessionId: string, token: string | undefined, user: AuthUser) {
        const session = await this.getOpenSession(sessionId, token, user);
        const now = new Date();

        if (session.expected_end_time && now >= session.expected_end_time) {
            return this.expire(sessionId, user.id, session.expected_end_time);
        }

        await this.prisma.examSession.update({
            where: { id: sessionId },
            data: { last_heartbeat: now },
        });

        return { status: session.status, expected_end_time: session.expected_end_time };
    }

    async end(sessionId: string, token: string | undefined, user: AuthUser) {
        const session = await this.getOpenSession(sessionId, token, user);
        const now = new Date();
        if (session.expected_end_time && now >= session.expected_end_time) {
            return this.expire(sessionId, user.id, session.expected_end_time);
        }

        return this.close(sessionId, now);
    }

    @Interval(5000)
    async closeExpired() {
        const sessions = await this.prisma.examSession.findMany({
            where: { status: 'IN_PROGRESS', expected_end_time: { lte: new Date() } },
        });

        for (const session of sessions) {
            await this.expire(session.id, session.student_id, session.expected_end_time!);
        }
    }

    private async expire(sessionId: string, userId: string, end_time: Date) {
        const { count } = await this.prisma.examSession.updateMany({
            where: { id: sessionId, status: 'IN_PROGRESS' },
            data: { status: 'COMPLETED', end_time },
        });

        if (count > 0) {
            this.gateway.notifyExpired(userId, sessionId, end_time);
        }

        return { status: 'COMPLETED' as const, end_time };
    }

    async addLogs(sessionId: string, token: string | undefined, user: AuthUser, events: LogEventDto[]) {
        const session = await this.getOwnSession(sessionId, token, user);
        const justEnded = session.end_time !== null && Date.now() - session.end_time.getTime() < LATE_LOGS_DELAY;

        if (session.status !== 'IN_PROGRESS' && !justEnded) {
            throw new ConflictException('La session est terminée');
        }

        const { count } = await this.prisma.eventLog.createMany({
            data: events.map((event) => ({
                session_id: sessionId,
                type: event.type,
                timestamp: new Date(event.timestamp),
                detail: event.detail,
            })),
        });

        return { count };
    }

    private async getOpenSession(sessionId: string, token: string | undefined, user: AuthUser) {
        const session = await this.getOwnSession(sessionId, token, user);

        if (session.status !== 'IN_PROGRESS') {
            throw new ConflictException('La session est terminée');
        }

        return session;
    }

    private async getOwnSession(sessionId: string, token: string | undefined, user: AuthUser) {
        const session = await this.prisma.examSession.findUnique({ where: { id: sessionId } });

        if (!session) {
            throw new NotFoundException('Session introuvable');
        }

        if (session.student_id !== user.id || !token || session.session_token !== hashToken(token)) {
            throw new ForbiddenException('Vous n\'avez pas accès à cette session');
        }

        return session;
    }

    private async close(sessionId: string, end_time: Date) {
        await this.prisma.examSession.update({
            where: { id: sessionId },
            data: { status: 'COMPLETED', end_time },
        });

        return { status: 'COMPLETED' as const, end_time };
    }
}
