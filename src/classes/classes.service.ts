import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateClassDto } from './dto/create-class.dto';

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
        await this.checkMembership(classId, user);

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

    async createClass(data: CreateClassDto, user: AuthUser) {
        return this.prisma.class.create({
            data: {
                name: data.name,
                term_session: data.term_session,
                students: { connect: { id: user.id } },
            },
        });
    }

    async enrollStudent(classId: string, email: string, user: AuthUser) {
        await this.checkMembership(classId, user);

        const student = await this.prisma.user.findFirst({
            where: { email, role: 'STUDENT' },
            select: { id: true, name: true, email: true, classes: { where: { id: classId }, select: { id: true } } },
        });

        if (!student) {
            throw new NotFoundException('Étudiant introuvable');
        }

        if (student.classes.length > 0) {
            throw new ConflictException('L\'étudiant est déjà inscrit à cette classe');
        }

        await this.prisma.class.update({
            where: { id: classId },
            data: { students: { connect: { id: student.id } } },
        });

        return { class_id: classId, student: { id: student.id, name: student.name, email: student.email } };
    }

    async removeStudent(classId: string, studentId: string, user: AuthUser) {
        await this.checkMembership(classId, user);

        const student = await this.prisma.user.findFirst({
            where: { id: studentId, role: 'STUDENT', classes: { some: { id: classId } } },
            select: {
                id: true,
                name: true,
                email: true,
                sessions: {
                    where: { status: 'IN_PROGRESS', expected_end_time: { gt: new Date() }, exam: { class_id: classId } },
                    select: { id: true },
                },
            },
        });

        if (!student) {
            throw new NotFoundException('Cet étudiant n\'est pas inscrit à cette classe');
        }

        if (student.sessions.length > 0) {
            throw new ConflictException('L\'étudiant a un examen en cours dans cette classe');
        }

        await this.prisma.class.update({
            where: { id: classId },
            data: { students: { disconnect: { id: student.id } } },
        });

        return { class_id: classId, student: { id: student.id, name: student.name, email: student.email } };
    }

    private async checkMembership(classId: string, user: AuthUser) {
        const membership = await this.prisma.class.findFirst({
            where: { id: classId, students: { some: { id: user.id } } },
        });

        if (!membership) {
            throw new ForbiddenException('Vous n\'avez pas accès à cette classe');
        }
    }
}
