import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateExamDto } from './dto/create-exam.dto';
import type { SetConfigurationDto } from './dto/set-configuration.dto';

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

    async createExam(data: CreateExamDto, user: AuthUser) {
        const membership = await this.prisma.class.findFirst({
            where: { id: data.class_id, students: { some: { id: user.id } } },
        });

        if (!membership) {
            throw new ForbiddenException('Vous n\'avez pas accès à cette classe');
        }

        const start_date = new Date(data.start_date);
        const end_date = new Date(data.end_date);

        if (end_date <= start_date) {
            throw new BadRequestException('La date de fin doit être après la date de début');
        }

        if (end_date <= new Date()) {
            throw new BadRequestException('La date de fin est déjà passée');
        }

        return this.prisma.exam.create({
            data: {
                class_id: data.class_id,
                name: data.name,
                start_date,
                end_date,
                duration_minutes: data.duration_minutes,
                allowed_attempts: data.allowed_attempts ?? 1,
            },
        });
    }

    async setConfiguration(examId: string, data: SetConfigurationDto, user: AuthUser) {
        const exam = await this.prisma.exam.findUnique({
            where: { id: examId },
            include: { class: { select: { students: { where: { id: user.id }, select: { id: true } } } } },
        });

        if (!exam) {
            throw new NotFoundException('Examen introuvable');
        }

        if (exam.class.students.length === 0) {
            throw new ForbiddenException('Vous n\'avez pas accès à cet examen');
        }

        const values = {
            blocked_sites: data.blocked_sites,
            allowed_apps: data.allowed_apps,
            server_exception_url: data.server_exception_url,
        };

        return this.prisma.examConfiguration.upsert({
            where: { exam_id: examId },
            create: { exam_id: examId, ...values },
            update: values,
        });
    }
}
