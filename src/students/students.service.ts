import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';

@Injectable()
export class StudentsService {
    constructor(private prisma: PrismaService) {}

    async getAllStudents() {
        return this.prisma.user.findMany({
            where: { role: 'STUDENT' },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                classes: true,
            },
        });
    }

    async getStudentById(id: string) {
        const student = await this.prisma.user.findFirst({
            where: { id, role: 'STUDENT' },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                classes: true,
            },
        });

        if (!student) {
            throw new NotFoundException(`Student with ID ${id} not found`);
        }
        return student;
    }

    async createStudent(data: { name: string; email: string; password: string }) {
        const hashedPassword = await bcrypt.hash(data.password, 10);
        return this.prisma.user.create({
            data: {
                name: data.name,
                email: data.email,
                password: hashedPassword,
                role: 'STUDENT',
            },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                classes: true,
            },
        });
    }

    async deleteStudent(id: string) {
        const existing = await this.prisma.user.findFirst({
            where: { id, role: 'STUDENT' },
        });

        if (!existing) {
            throw new NotFoundException(`Student with ID ${id} not found`);
        }

        return this.prisma.user.delete({
            where: { id },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
            },
        });
    }
}
