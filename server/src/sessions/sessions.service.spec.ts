import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { hashToken, SessionsService } from './sessions.service';

describe('SessionsService', () => {
  const student = {
    id: 's1',
    name: 'A',
    email: 'a@example.edu',
    role: 'STUDENT' as const,
  };
  const minute = 60 * 1000;

  const setup = (changes: object = {}) => {
    const exam = {
      id: 'e1',
      duration_minutes: 30,
      end_date: new Date(Date.now() + 120 * minute),
      sessions: [] as object[],
      ...changes,
    };
    const create = jest.fn().mockResolvedValue({ id: 'new' });
    const update = jest.fn().mockResolvedValue({});
    const findFirst = jest.fn().mockResolvedValue(null);
    const service = new SessionsService(
      { examSession: { create, update, findFirst } } as never,
      { getAccessibleExam: jest.fn().mockResolvedValue(exam) } as never,
      {} as never,
    );
    return { service, exam, create, update, findFirst };
  };

  it("crée une session et ne conserve que l'empreinte du jeton", async () => {
    const { service, create } = setup();

    const result = await service.start('e1', student);
    const { data } = create.mock.calls[0][0];

    expect(result.sessionId).toBe('new');
    expect(data.session_token).toBe(hashToken(result.sessionToken));
    expect(data.expected_end_time.getTime() - data.start_time.getTime()).toBe(
      30 * minute,
    );
  });

  it("termine la session à la fin de l'examen si elle arrive avant la durée prévue", async () => {
    const { service, exam } = setup({
      end_date: new Date(Date.now() + 10 * minute),
    });

    const result = await service.start('e1', student);

    expect(result.expected_end_time).toEqual(exam.end_date);
  });

  it("donne à un enseignant la durée complète après la fin de l'examen", async () => {
    const { service, create } = setup({
      end_date: new Date(Date.now() - minute),
    });

    await service.start('e1', { ...student, id: 't1', role: 'TEACHER' });
    const { data } = create.mock.calls[0][0];

    expect(data.expected_end_time.getTime() - data.start_time.getTime()).toBe(
      30 * minute,
    );
  });

  it("reprend la session en cours sans changer l'heure de fin", async () => {
    const expected_end_time = new Date(Date.now() + 5 * minute);
    const { service, create } = setup({
      sessions: [{ id: 'old', status: 'IN_PROGRESS', expected_end_time }],
    });

    const result = await service.start('e1', student);

    expect(result).toMatchObject({ sessionId: 'old', expected_end_time });
    expect(create).not.toHaveBeenCalled();
  });

  it("clôture une session expirée avant d'en créer une nouvelle", async () => {
    const expected_end_time = new Date(Date.now() - minute);
    const { service, update } = setup({
      sessions: [{ id: 'old', status: 'IN_PROGRESS', expected_end_time }],
    });

    const result = await service.start('e1', student);

    expect(update).toHaveBeenCalledWith({
      where: { id: 'old' },
      data: { status: 'COMPLETED', end_time: expected_end_time },
    });
    expect(result.sessionId).toBe('new');
  });

  it('retourne 409 si une session est créée au même moment', async () => {
    const { service, create } = setup();
    create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('', {
        code: 'P2002',
        clientVersion: '7',
      }),
    );

    await expect(service.start('e1', student)).rejects.toThrow(
      ConflictException,
    );
  });

  it("refuse un deuxième examen pendant qu'un autre est en cours", async () => {
    const { service, create, findFirst } = setup();
    findFirst.mockResolvedValue({ exam: { name: 'Examen pratique' } });

    await expect(service.start('e1', student)).rejects.toThrow(
      'Examen pratique',
    );
    expect(create).not.toHaveBeenCalled();
  });

  it("ne limite pas les sessions de test d'un enseignant", async () => {
    const { service, findFirst } = setup();
    findFirst.mockResolvedValue({ exam: { name: 'Examen pratique' } });

    await expect(
      service.start('e1', { ...student, id: 't1', role: 'TEACHER' }),
    ).resolves.toBeDefined();
  });

  it('retourne la session en cours sans en créer une', async () => {
    const { service, create, findFirst } = setup();
    findFirst.mockResolvedValue({ exam: { id: 'e1' } });

    await expect(service.current(student)).resolves.toEqual({
      session: { exam: { id: 'e1' } },
    });
    expect(findFirst.mock.calls[0][0].where.student_id).toBe('s1');
    expect(create).not.toHaveBeenCalled();
  });

  const open = (changes: object = {}) => ({
    id: 'x1',
    student_id: 's1',
    status: 'IN_PROGRESS',
    session_token: hashToken('jeton'),
    expected_end_time: new Date(Date.now() + 5 * minute),
    ...changes,
  });

  const serviceFor = (
    session: object | null,
    expired: object[] = [],
    count = 1,
  ) => {
    const update = jest.fn().mockResolvedValue({});
    const updateMany = jest.fn().mockResolvedValue({ count });
    const findUnique = jest.fn().mockResolvedValue(session);
    const findMany = jest.fn().mockResolvedValue(expired);
    const notifyExpired = jest.fn();
    const service = new SessionsService(
      { examSession: { findUnique, findMany, update, updateMany } } as never,
      {} as never,
      { notifyExpired } as never,
    );
    return { service, update, updateMany, notifyExpired };
  };

  it('enregistre un signal de présence', async () => {
    const { service, update } = serviceFor(open());

    await expect(
      service.heartbeat('x1', 'jeton', student),
    ).resolves.toMatchObject({ status: 'IN_PROGRESS' });
    expect(update.mock.calls[0][0].data.last_heartbeat).toBeInstanceOf(Date);
  });

  it('clôture la session au signal de présence si le temps est écoulé', async () => {
    const expected_end_time = new Date(Date.now() - minute);
    const { service, notifyExpired } = serviceFor(open({ expected_end_time }));

    await expect(service.heartbeat('x1', 'jeton', student)).resolves.toEqual({
      status: 'COMPLETED',
      end_time: expected_end_time,
    });
    expect(notifyExpired).toHaveBeenCalledWith('s1', 'x1', expected_end_time);
  });

  it("clôture la session à la demande de l'étudiant", async () => {
    const { service, update } = serviceFor(open());

    await expect(service.end('x1', 'jeton', student)).resolves.toMatchObject({
      status: 'COMPLETED',
    });
    expect(update.mock.calls[0][0].data.status).toBe('COMPLETED');
  });

  it.each([
    ["d'un autre étudiant", open({ student_id: 's2' }), 'jeton'],
    ['avec un mauvais jeton', open(), 'autre'],
    ['sans jeton', open(), undefined],
  ])('refuse une session %s', async (_, session, token) => {
    const { service, update } = serviceFor(session);

    await expect(service.heartbeat('x1', token, student)).rejects.toThrow(
      ForbiddenException,
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('refuse une session introuvable', async () => {
    await expect(
      serviceFor(null).service.end('x1', 'jeton', student),
    ).rejects.toThrow(NotFoundException);
  });

  it('refuse une session déjà terminée', async () => {
    const { service } = serviceFor(open({ status: 'COMPLETED' }));

    await expect(service.heartbeat('x1', 'jeton', student)).rejects.toThrow(
      ConflictException,
    );
  });

  it('clôture les sessions expirées et avertit les étudiants', async () => {
    const expected_end_time = new Date(Date.now() - minute);
    const { service, updateMany, notifyExpired } = serviceFor(null, [
      open({ expected_end_time }),
    ]);

    await service.closeExpired();

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'x1', status: 'IN_PROGRESS' },
      data: { status: 'COMPLETED', end_time: expected_end_time },
    });
    expect(notifyExpired).toHaveBeenCalledWith('s1', 'x1', expected_end_time);
  });

  it("n'avertit pas si la session a déjà été clôturée", async () => {
    const { service, notifyExpired } = serviceFor(null, [open()], 0);

    await service.closeExpired();

    expect(notifyExpired).not.toHaveBeenCalled();
  });

  const events = [
    {
      type: 'app_launch',
      timestamp: new Date().toISOString(),
      detail: { processName: 'a.exe' },
    },
  ];

  const logsFor = (session: object) => {
    const createMany = jest.fn().mockResolvedValue({ count: 1 });
    const findUnique = jest.fn().mockResolvedValue(session);
    const service = new SessionsService(
      { examSession: { findUnique }, eventLog: { createMany } } as never,
      {} as never,
      {} as never,
    );
    return { service, createMany };
  };

  it.each([
    ['en cours', open({ end_time: null })],
    [
      "terminée depuis moins d'une minute",
      open({ status: 'COMPLETED', end_time: new Date(Date.now() - 5000) }),
    ],
  ])("enregistre les événements d'une session %s", async (_, session) => {
    const { service, createMany } = logsFor(session);

    await expect(
      service.addLogs('x1', 'jeton', student, events),
    ).resolves.toEqual({ count: 1 });
    expect(createMany.mock.calls[0][0].data[0]).toMatchObject({
      session_id: 'x1',
      type: 'app_launch',
    });
  });

  it("refuse les événements d'une session terminée depuis longtemps", async () => {
    const { service, createMany } = logsFor(
      open({
        status: 'COMPLETED',
        end_time: new Date(Date.now() - 2 * minute),
      }),
    );

    await expect(
      service.addLogs('x1', 'jeton', student, events),
    ).rejects.toThrow(ConflictException);
    expect(createMany).not.toHaveBeenCalled();
  });

  it('refuse les événements avec un mauvais jeton', async () => {
    const { service } = logsFor(open({ end_time: null }));

    await expect(
      service.addLogs('x1', 'autre', student, events),
    ).rejects.toThrow(ForbiddenException);
  });
});
