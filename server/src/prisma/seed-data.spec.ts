import {
  buildExams,
  buildLogs,
  buildSession,
  buildStudents,
  TEACHERS,
} from './seed-data';

describe('données de test', () => {
  const now = new Date('2026-11-02T12:00:00Z');
  const exams = buildExams(now);

  it('termine chaque examen après son début et laisse assez de temps pour le faire', () => {
    for (const exam of exams) {
      const window = exam.end_date.getTime() - exam.start_date.getTime();
      expect(window).toBeGreaterThanOrEqual(exam.duration_minutes * 60 * 1000);
    }
  });

  it('contient des examens terminés, en cours et à venir', () => {
    expect(exams.some((e) => e.end_date < now)).toBe(true);
    expect(exams.some((e) => e.start_date <= now && e.end_date > now)).toBe(
      true,
    );
    expect(exams.some((e) => e.start_date > now)).toBe(true);
  });

  it('contient un examen de démonstration de 2 minutes ouvert à student0', () => {
    const demo = exams.find((e) => e.duration_minutes === 2)!;

    expect(demo.start_date <= now && demo.end_date > now).toBe(true);
    expect(buildStudents()[0].classes).toContain(demo.classIndex);
  });

  it('crée des sessions seulement pour les examens terminés', () => {
    for (const exam of exams) {
      expect(buildSession(exam, 0, now) !== null).toBe(exam.end_date < now);
    }
  });

  it('garde les sessions et les événements dans les limites de temps', () => {
    const exam = exams.find((e) => e.end_date < now)!;

    for (let i = 0; i < 20; i++) {
      const session = buildSession(exam, i, now)!;
      expect(session.start_time >= exam.start_date).toBe(true);
      expect(session.end_time <= exam.end_date).toBe(true);

      for (const log of buildLogs(session, i)) {
        expect(log.timestamp > session.start_time).toBe(true);
        expect(log.timestamp < session.end_time).toBe(true);
      }
    }
  });

  it('donne des courriels uniques et des noms distincts aux étudiants', () => {
    const students = buildStudents();

    expect(new Set(students.map((s) => s.email)).size).toBe(students.length);
    expect(new Set(students.map((s) => s.name)).size).toBe(students.length);
  });

  it('attribue chaque classe à un seul enseignant', () => {
    expect(TEACHERS.flatMap((t) => t.classes).sort()).toEqual([0, 1, 2, 3, 4]);
  });
});
