import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class StudentsService {
    constructor(private prisma: PrismaService) {}

    async getAllStudents() {
        return this.prisma.student.findMany({
            include: { classes: true }
        });
    }

    async getStudentById(id: string) {
        const student = await this.prisma.student.findUnique({
            where: { id },
            include: { classes: true }
        });

        if (!student) {
            throw new NotFoundException(`Student with ID ${id} not found`);
        }
        return student;
    }

    async createStudent(data: { name: string; email: string; password: string }) {
        return this.prisma.student.create({
            data: {
                name: data.name,
                email: data.email,
                password: data.password, //TODO: Hasher les mots de passes plus tard!!!
            },
        });
    }

    //TODO: Trouver étudiants par la classe, étudiant par la session d'exam. (Plus tard Étudiant -> Voir tous ses event_log)
}