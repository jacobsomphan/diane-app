const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

export const CLASS_NAMES = [
    'Introduction à la programmation',
    'Bases de données',
    'Développement d\'applications mobiles',
    'Sécurité Web',
    'Algorithmes',
];

export const TEACHERS = [
    { name: 'Professeur Dupont', email: 'prof.dupont@example.edu', classes: [0, 1, 2] },
    { name: 'Professeur Tremblay', email: 'prof.tremblay@example.edu', classes: [3, 4] },
];

const FIRST_NAMES = ['Alice', 'Bob', 'Charlie', 'Diana', 'Ethan', 'Fiona', 'George', 'Hannah', 'Ian', 'Julia', 'Kevin', 'Luna', 'Mason', 'Nora', 'Oliver', 'Penelope', 'Quinn', 'Riley', 'Samuel', 'Tara'];
const LAST_NAMES = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez'];

const APPS = ['VS Code', 'Eclipse', 'Android Studio', 'Calculator', 'Notepad'];
const BLOCKED_SITES = ['stackoverflow.com', 'github.com', 'chatgpt.com', 'reddit.com', 'discord.com'];

export function buildStudents(count = 40) {
    return Array.from({ length: count }, (_, i) => ({
        name: `${FIRST_NAMES[i % FIRST_NAMES.length]} ${LAST_NAMES[(i + Math.floor(i / FIRST_NAMES.length)) % LAST_NAMES.length]}`,
        email: `student${i}@example.edu`,
        classes: [i % CLASS_NAMES.length, (i + 1) % CLASS_NAMES.length],
    }));
}

export function buildExams(now: Date) {
    const at = (offset: number) => new Date(now.getTime() + offset);

    const exams = CLASS_NAMES.flatMap((_, classIndex) => [
        {
            classIndex,
            name: 'Examen intra',
            start_date: at(-7 * DAY),
            end_date: at(-7 * DAY + 180 * MINUTE),
            duration_minutes: 120,
            allowed_attempts: 1,
        },
        {
            classIndex,
            name: 'Examen pratique',
            start_date: at(-60 * MINUTE),
            end_date: at(30 * DAY),
            duration_minutes: 90,
            allowed_attempts: 1,
        },
        {
            classIndex,
            name: 'Examen final',
            start_date: at(45 * DAY),
            end_date: at(45 * DAY + 240 * MINUTE),
            duration_minutes: 180,
            allowed_attempts: 1,
        },
    ]);

    exams.push({
        classIndex: 0,
        name: 'Examen de démonstration',
        start_date: at(-60 * MINUTE),
        end_date: at(30 * DAY),
        duration_minutes: 2,
        allowed_attempts: 10,
    });

    return exams;
}

export function buildConfiguration(index: number) {
    return {
        blocked_sites: [0, 1, 2].map((i) => BLOCKED_SITES[(index + i) % BLOCKED_SITES.length]),
        allowed_apps: [0, 1].map((i) => APPS[(index + i) % APPS.length]),
        server_exception_url: 'https://api.university-exam-server.local',
    };
}

export function buildSession(
    exam: { start_date: Date; end_date: Date; duration_minutes: number },
    index: number,
    now: Date,
) {
    if (exam.end_date >= now) {
        return null;
    }

    const start = new Date(exam.start_date.getTime() + (index % 10) * MINUTE);
    const end = new Date(
        Math.min(start.getTime() + exam.duration_minutes * MINUTE, exam.end_date.getTime()),
    );

    return { status: 'COMPLETED' as const, start_time: start, end_time: end, last_heartbeat: end };
}

export function buildLogs(session: { start_time: Date; end_time: Date }, index: number) {
    const count = 3 + (index % 4);
    const step = (session.end_time.getTime() - session.start_time.getTime()) / (count + 1);

    return Array.from({ length: count }, (_, i) => {
        const timestamp = new Date(session.start_time.getTime() + step * (i + 1));
        const app = APPS[(index + i) % APPS.length];
        const processName = `${app.toLowerCase().replace(' ', '')}.exe`;

        switch ((index + i) % 3) {
            case 0:
                return { timestamp, type: 'app_focus', detail: { processName, durationSeconds: 30 + i * 15 } };
            case 1:
                return { timestamp, type: 'app_launch', detail: { processName } };
            default:
                return {
                    timestamp,
                    type: 'blocked_site_attempt',
                    detail: { url: BLOCKED_SITES[(index + i) % BLOCKED_SITES.length], browser: 'Chrome' },
                };
        }
    });
}
