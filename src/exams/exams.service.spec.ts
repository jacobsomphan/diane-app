import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ExamsService } from './exams.service';

describe('ExamsService', () => {
  const student = {
    id: 's1',
    name: 'A',
    email: 'a@example.edu',
    role: 'STUDENT' as const,
  };
  const teacher = { ...student, id: 't1', role: 'TEACHER' as const };
  const hour = 60 * 60 * 1000;

  const exam = (changes: object = {}) => ({
    id: 'e1',
    start_date: new Date(Date.now() - hour),
    end_date: new Date(Date.now() + hour),
    duration_minutes: 30,
    allowed_attempts: 1,
    configuration: {
      blocked_sites: ['a.com'],
      allowed_apps: ['VS Code'],
      server_exception_url: 'https://x',
    },
    class: { students: [{ id: 's1' }] },
    sessions: [] as { status: string; expected_end_time?: Date }[],
    ...changes,
  });

  const serviceFor = (result: object | null) =>
    new ExamsService({
      exam: { findUnique: jest.fn().mockResolvedValue(result) },
    } as never);

  it('retourne la configuration à un étudiant inscrit', async () => {
    await expect(
      serviceFor(exam()).getConfiguration('e1', student),
    ).resolves.toMatchObject({
      exam_id: 'e1',
      duration_minutes: 30,
      blocked_sites: ['a.com'],
    });
  });

  it('signale un examen introuvable', async () => {
    await expect(
      serviceFor(null).getConfiguration('e1', student),
    ).rejects.toThrow(NotFoundException);
  });

  it("refuse un étudiant qui n'est pas inscrit à la classe", async () => {
    const service = serviceFor(exam({ class: { students: [] } }));

    await expect(service.getConfiguration('e1', student)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it.each([
    ['avant le début', { start_date: new Date(Date.now() + hour) }],
    ['après la fin', { end_date: new Date(Date.now() - 1000) }],
    ['sans tentative restante', { sessions: [{ status: 'COMPLETED' }] }],
  ])('refuse un étudiant %s', async (_, changes) => {
    await expect(
      serviceFor(exam(changes)).getConfiguration('e1', student),
    ).rejects.toThrow(ForbiddenException);
  });

  it('permet de reprendre une session en cours', async () => {
    const sessions = [
      { status: 'IN_PROGRESS', expected_end_time: new Date(Date.now() + hour) },
    ];
    const service = serviceFor(exam({ sessions }));

    await expect(
      service.getConfiguration('e1', student),
    ).resolves.toBeDefined();
  });

  it('permet à un enseignant de la classe de consulter un examen terminé', async () => {
    const service = serviceFor(exam({ end_date: new Date(Date.now() - 1000) }));

    await expect(
      service.getConfiguration('e1', teacher),
    ).resolves.toBeDefined();
  });

  const newExam = (changes: object = {}) => ({
    class_id: 'c1',
    name: 'Examen',
    start_date: new Date(Date.now() + hour).toISOString(),
    end_date: new Date(Date.now() + 3 * hour).toISOString(),
    duration_minutes: 60,
    ...changes,
  });

  const creation = (membership: object | null) => {
    const create = jest.fn().mockResolvedValue({ id: 'e2' });
    const service = new ExamsService({
      class: { findFirst: jest.fn().mockResolvedValue(membership) },
      exam: { create },
    } as never);
    return { service, create };
  };

  it('crée un examen avec une tentative par défaut', async () => {
    const { service, create } = creation({ id: 'c1' });

    await service.createExam(newExam(), teacher);

    expect(create.mock.calls[0][0].data.allowed_attempts).toBe(1);
  });

  it.each([
    ["dans la classe d'un autre enseignant", null, {}, ForbiddenException],
    [
      'qui finit avant son début',
      { id: 'c1' },
      { end_date: new Date(Date.now()).toISOString() },
      BadRequestException,
    ],
    [
      'déjà terminé',
      { id: 'c1' },
      {
        start_date: new Date(Date.now() - 2 * hour).toISOString(),
        end_date: new Date(Date.now() - hour).toISOString(),
      },
      BadRequestException,
    ],
  ])('refuse un examen %s', async (_, membership, changes, error) => {
    const { service, create } = creation(membership);

    await expect(service.createExam(newExam(changes), teacher)).rejects.toThrow(
      error,
    );
    expect(create).not.toHaveBeenCalled();
  });

  const settings = {
    blocked_sites: ['a.com'],
    allowed_apps: [],
    server_exception_url: 'https://x',
  };

  const configuration = (found: object | null) => {
    const upsert = jest.fn().mockResolvedValue({});
    const service = new ExamsService({
      exam: { findUnique: jest.fn().mockResolvedValue(found) },
      examConfiguration: { upsert },
    } as never);
    return { service, upsert };
  };

  it('crée ou remplace la configuration', async () => {
    const { service, upsert } = configuration({
      class: { students: [{ id: 't1' }] },
    });

    await service.setConfiguration('e1', settings, teacher);

    expect(upsert).toHaveBeenCalledWith({
      where: { exam_id: 'e1' },
      create: { exam_id: 'e1', ...settings },
      update: settings,
    });
  });

  it.each([
    ["d'un examen introuvable", null, NotFoundException],
    [
      "de l'examen d'un autre enseignant",
      { class: { students: [] } },
      ForbiddenException,
    ],
  ])('refuse la configuration %s', async (_, found, error) => {
    const { service, upsert } = configuration(found);

    await expect(
      service.setConfiguration('e1', settings, teacher),
    ).rejects.toThrow(error);
    expect(upsert).not.toHaveBeenCalled();
  });
});
