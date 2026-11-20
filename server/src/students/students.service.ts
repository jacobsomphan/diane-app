import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/auth-user';
import { memberSelect } from '../classes/class-access';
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
      throw new NotFoundException(
        `Aucun étudiant trouvé avec l'identifiant ${id}`,
      );
    }
    return student;
  }

  async createStudent(data: { name: string; email: string; password: string }) {
    const existing = await this.prisma.user.findUnique({
      where: { email: data.email },
    });

    if (existing) {
      throw new ConflictException(`Le courriel ${data.email} est déjà utilisé`);
    }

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

  async deleteStudent(id: string, teacher: AuthUser) {
    const existing = await this.prisma.user.findFirst({
      where: { id, role: 'STUDENT' },
      select: {
        classes: {
          where: { students: { none: { id: teacher.id } } },
          select: { id: true },
        },
        sessions: {
          select: {
            status: true,
            expected_end_time: true,
            exam: {
              select: {
                class: { select: { students: memberSelect(teacher.id) } },
              },
            },
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException(
        `Aucun étudiant trouvé avec l'identifiant ${id}`,
      );
    }

    const elsewhere = existing.sessions.some(
      (session) => session.exam.class.students.length === 0,
    );

    if (existing.classes.length > 0 || elsewhere) {
      throw new ForbiddenException(
        "Cet étudiant a des cours avec d'autres enseignants",
      );
    }

    const now = new Date();
    const writing = existing.sessions.some(
      (session) =>
        session.status === 'IN_PROGRESS' &&
        session.expected_end_time !== null &&
        session.expected_end_time > now,
    );

    if (writing) {
      throw new ConflictException("L'étudiant a un examen en cours");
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
