import 'dotenv/config';
import { PrismaClient } from '../generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import {
    buildConfiguration,
    buildExams,
    buildLogs,
    buildSession,
    buildStudents,
    CLASS_NAMES,
    TEACHERS,
} from './seed-data';

const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
    console.log('Nettoyage de la base de données...');
    await prisma.eventLog.deleteMany();
    await prisma.examSession.deleteMany();
    await prisma.examConfiguration.deleteMany();
    await prisma.exam.deleteMany();
    await prisma.user.deleteMany();
    await prisma.class.deleteMany();

    console.log('Génération des données de test...');

    const now = new Date();
    const defaultPassword = 'password123';
    const password = await bcrypt.hash(defaultPassword, 10);

    const classIds: string[] = [];
    for (const name of CLASS_NAMES) {
        const created = await prisma.class.create({
            data: { name, term_session: 'Automne 2026' },
        });
        classIds.push(created.id);
    }

    const connect = (indexes: number[]) => ({ connect: indexes.map((i) => ({ id: classIds[i] })) });

    for (const teacher of TEACHERS) {
        await prisma.user.create({
            data: {
                name: teacher.name,
                email: teacher.email,
                password,
                role: 'TEACHER',
                classes: connect(teacher.classes),
            },
        });
    }

    const students: { id: string; classes: number[] }[] = [];
    for (const student of buildStudents()) {
        const created = await prisma.user.create({
            data: {
                name: student.name,
                email: student.email,
                password,
                role: 'STUDENT',
                classes: connect(student.classes),
            },
        });
        students.push({ id: created.id, classes: student.classes });
    }

    const exams = buildExams(now);
    let sessionCount = 0;
    let logCount = 0;

    for (const [examIndex, { classIndex, ...exam }] of exams.entries()) {
        const created = await prisma.exam.create({
            data: {
                ...exam,
                class_id: classIds[classIndex],
                configuration: { create: buildConfiguration(examIndex) },
            },
        });

        const enrolled = students.filter((student) => student.classes.includes(classIndex));
        for (const [studentIndex, student] of enrolled.entries()) {
            const session = buildSession(exam, studentIndex, now);
            if (!session) {
                continue;
            }

            const logs = buildLogs(session, studentIndex);
            await prisma.examSession.create({
                data: {
                    ...session,
                    exam_id: created.id,
                    student_id: student.id,
                    logs: { create: logs },
                },
            });
            sessionCount++;
            logCount += logs.length;
        }
    }

    console.log('Génération terminée :');
    console.log(`- ${classIds.length} classes`);
    console.log(`- ${TEACHERS.length} enseignants (mot de passe : ${defaultPassword})`);
    console.log(`- ${students.length} étudiants (mot de passe : ${defaultPassword})`);
    console.log(`- ${exams.length} examens avec leur configuration`);
    console.log(`- ${sessionCount} sessions d'examen`);
    console.log(`- ${logCount} événements journalisés`);
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
