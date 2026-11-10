import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ExamsService } from './exams.service';

describe('ExamsService', () => {
  const student = { id: 's1', name: 'A', email: 'a@example.edu', role: 'STUDENT' as const };
  const teacher = { ...student, id: 't1', role: 'TEACHER' as const };
  const hour = 60 * 60 * 1000;

  const exam = (changes: object = {}) => ({
    id: 'e1',
    start_date: new Date(Date.now() - hour),
    end_date: new Date(Date.now() + hour),
    duration_minutes: 30,
    allowed_attempts: 1,
    configuration: { blocked_sites: ['a.com'], allowed_apps: ['VS Code'], server_exception_url: 'https://x' },
    class: { students: [{ id: 's1' }] },
    sessions: [] as { status: string; expected_end_time?: Date }[],
    ...changes,
  });

  const serviceFor = (result: object | null) =>
    new ExamsService({ exam: { findUnique: jest.fn().mockResolvedValue(result) } } as never);

  it('retourne la configuration à un étudiant inscrit', async () => {
    await expect(serviceFor(exam()).getConfiguration('e1', student)).resolves.toMatchObject({
      exam_id: 'e1',
      duration_minutes: 30,
      blocked_sites: ['a.com'],
    });
  });

  it('signale un examen introuvable', async () => {
    await expect(serviceFor(null).getConfiguration('e1', student)).rejects.toThrow(NotFoundException);
  });

  it('refuse un étudiant qui n\'est pas inscrit à la classe', async () => {
    const service = serviceFor(exam({ class: { students: [] } }));

    await expect(service.getConfiguration('e1', student)).rejects.toThrow(ForbiddenException);
  });

  it.each([
    ['avant le début', { start_date: new Date(Date.now() + hour) }],
    ['après la fin', { end_date: new Date(Date.now() - 1000) }],
    ['sans tentative restante', { sessions: [{ status: 'COMPLETED' }] }],
  ])('refuse un étudiant %s', async (_, changes) => {
    await expect(serviceFor(exam(changes)).getConfiguration('e1', student)).rejects.toThrow(ForbiddenException);
  });

  it('permet de reprendre une session en cours', async () => {
    const sessions = [{ status: 'IN_PROGRESS', expected_end_time: new Date(Date.now() + hour) }];
    const service = serviceFor(exam({ sessions }));

    await expect(service.getConfiguration('e1', student)).resolves.toBeDefined();
  });

  it('permet à un enseignant de la classe de consulter un examen terminé', async () => {
    const service = serviceFor(exam({ end_date: new Date(Date.now() - 1000) }));

    await expect(service.getConfiguration('e1', teacher)).resolves.toBeDefined();
  });
});
