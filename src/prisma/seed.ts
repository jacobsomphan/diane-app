/* FICHIER DE PEUPLEMENT (SEED) AVEC UTILISATEURS ET MOTS DE PASSE HACHÉS BCRYPT.
*
* */

import 'dotenv/config';
import { PrismaClient } from '../generated/prisma/client';
import { PrismaPg } from "@prisma/adapter-pg";
import * as bcrypt from 'bcrypt';

const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:root@localhost:5432/diane_api_client?schema=public';

const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString })
});

// --- FONCTIONS UTILITAIRES POUR L'ALÉATOIRE ---
const randomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const randomElement = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const randomElements = <T>(arr: T[], count: number): T[] => {
    const shuffled = [...arr].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, count);
};

async function main() {
    console.log('Nettoyage de la base de données...');
    await prisma.eventLog.deleteMany();
    await prisma.examSession.deleteMany();
    await prisma.examConfiguration.deleteMany();
    await prisma.exam.deleteMany();
    await prisma.user.deleteMany();
    await prisma.class.deleteMany();

    console.log('Génération de données massives en cours...');

    // Mot de passe par défaut haché avec bcrypt pour les tests
    const defaultPassword = 'password123';
    const hashedPassword = await bcrypt.hash(defaultPassword, 10);

    // 1. GÉNÉRER DES CLASSES
    const classNames = ['Introduction to Programming', 'Database Systems', 'Mobile App Development', 'Web Security', 'Algorithms'];
    const classes = [];
    for (const name of classNames) {
        const newClass = await prisma.class.create({
            data: { name, term_session: 'Fall 2026' },
        });
        classes.push(newClass);
    }

    // 2. CRÉER DES ENSEIGNANTS (TEACHER)
    const teachers = [
        { name: 'Professeur Dupont', email: 'prof.dupont@example.edu' },
        { name: 'Professeur Tremblay', email: 'prof.tremblay@example.edu' },
    ];
    for (const t of teachers) {
        await prisma.user.create({
            data: {
                name: t.name,
                email: t.email,
                password: hashedPassword,
                role: 'TEACHER',
                classes: { connect: classes.map(c => ({ id: c.id })) },
            },
        });
    }

    // 3. GÉNÉRER 40 ÉTUDIANTS (STUDENT)
    const firstNames = ['Alice', 'Bob', 'Charlie', 'Diana', 'Ethan', 'Fiona', 'George', 'Hannah', 'Ian', 'Julia', 'Kevin', 'Luna', 'Mason', 'Nora', 'Oliver', 'Penelope', 'Quinn', 'Riley', 'Samuel', 'Tara'];
    const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez'];
    const students = [];

    for (let i = 0; i < 40; i++) {
        const studentClasses = randomElements(classes, randomInt(1, 3)); // Chaque étudiant est dans 1 à 3 classes
        const student = await prisma.user.create({
            data: {
                name: `${randomElement(firstNames)} ${randomElement(lastNames)}`,
                email: `student${i}@example.edu`,
                password: hashedPassword,
                role: 'STUDENT',
                classes: { connect: studentClasses.map(c => ({ id: c.id })) },
            },
        });
        students.push(student);
    }

    // 4. GÉNÉRER DES EXAMENS ET CONFIGURATIONS (2 par classe)
    const exams = [];
    const apps = ['VS Code', 'Chrome', 'Firefox', 'Calculator', 'Eclipse', 'Android Studio', 'Notepad'];
    const sites = ['stackoverflow.com', 'github.com', 'chatgpt.com', 'reddit.com', 'discord.com'];

    for (const cls of classes) {
        for (let i = 1; i <= 2; i++) {
            const exam = await prisma.exam.create({
                data: {
                    name: i === 1 ? 'Midterm Exam' : 'Final Exam',
                    start_date: new Date(new Date().getTime() - randomInt(-100000000, 100000000)), // Dates passées ou futures
                    end_date: new Date(new Date().getTime() + 1000 * 60 * 60 * 2),
                    duration_minutes: randomElement([60, 90, 120, 180]),
                    allowed_attempts: 1,
                    class_id: cls.id,
                    configuration: {
                        create: {
                            blocked_sites: randomElements(sites, 3),
                            allowed_apps: randomElements(apps, 2),
                            server_exception_url: 'https://api.university-exam-server.local',
                        }
                    }
                },
            });
            exams.push(exam);
        }
    }

    // 5. GÉNÉRER DES SESSIONS ET DES LOGS POUR CHAQUE ÉTUDIANT DANS CHAQUE EXAMEN
    const eventLogsData = [];
    let sessionCount = 0;

    for (const exam of exams) {
        // Trouver les étudiants inscrits à la classe de cet examen
        const enrolledStudents = await prisma.user.findMany({
            where: {
                role: 'STUDENT',
                classes: { some: { id: exam.class_id } }
            }
        });

        for (const student of enrolledStudents) {
            const statuses: ('NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED')[] = ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'];
            const status = randomElement(statuses);

            const session = await prisma.examSession.create({
                data: {
                    exam_id: exam.id,
                    student_id: student.id,
                    status: status,
                    start_time: status !== 'NOT_STARTED' ? new Date(new Date().getTime() - randomInt(1000, 5000000)) : null,
                    end_time: status === 'COMPLETED' ? new Date() : null,
                    last_heartbeat: status === 'IN_PROGRESS' ? new Date() : null,
                },
            });
            sessionCount++;

            // Générer entre 2 et 10 logs par session active ou terminée
            if (status !== 'NOT_STARTED') {
                const logCount = randomInt(2, 10);
                for (let l = 0; l < logCount; l++) {
                    const isAppLog = Math.random() > 0.5;
                    eventLogsData.push({
                        session_id: session.id,
                        type: isAppLog ? 'app_focus' : 'blocked_site_attempt',
                        detail: isAppLog
                            ? { processName: `${randomElement(apps).toLowerCase().replace(' ', '')}.exe`, durationSeconds: randomInt(10, 300) }
                            : { url: randomElement(sites), browser: randomElement(['Chrome', 'Firefox', 'Edge']) }
                    });
                }
            }
        }
    }

    // Insertion en masse des logs d'événements pour de meilleures performances
    if (eventLogsData.length > 0) {
        await prisma.eventLog.createMany({
            data: eventLogsData,
        });
    }

    console.log(`✅ Succès ! Génération terminée :`);
    console.log(`- ${classes.length} Classes`);
    console.log(`- ${teachers.length} Enseignants (mot de passe: '${defaultPassword}')`);
    console.log(`- ${students.length} Étudiants (mot de passe: '${defaultPassword}')`);
    console.log(`- ${exams.length} Examens (et Configurations)`);
    console.log(`- ${sessionCount} Sessions d'examen`);
    console.log(`- ${eventLogsData.length} Logs d'événements`);
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
