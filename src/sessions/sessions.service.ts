import { ConflictException, Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import type { AuthUser } from '../auth/auth-user';
import { ExamsService } from '../exams/exams.service';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class SessionsService {
    constructor(
        private prisma: PrismaService,
        private examsService: ExamsService,
    ) {}

    async start(examId: string, user: AuthUser) {
        const exam = await this.examsService.getAccessibleExam(examId, user);
        const now = new Date();
        const token = randomBytes(32).toString('hex');
        const session_token = hashToken(token);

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
        const expected_end_time = durationEnd < exam.end_date ? durationEnd : exam.end_date;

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
}
