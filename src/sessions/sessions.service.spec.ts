import { ConflictException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { hashToken, SessionsService } from './sessions.service';

describe('SessionsService', () => {
  const student = { id: 's1', name: 'A', email: 'a@example.edu', role: 'STUDENT' as const };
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
    const service = new SessionsService(
      { examSession: { create, update } } as never,
      { getAccessibleExam: jest.fn().mockResolvedValue(exam) } as never,
    );
    return { service, exam, create, update };
  };

  it('crée une session et ne conserve que l\'empreinte du jeton', async () => {
    const { service, create } = setup();

    const result = await service.start('e1', student);
    const { data } = create.mock.calls[0][0];

    expect(result.sessionId).toBe('new');
    expect(data.session_token).toBe(hashToken(result.sessionToken));
    expect(data.expected_end_time.getTime() - data.start_time.getTime()).toBe(30 * minute);
  });

  it('termine la session à la fin de l\'examen si elle arrive avant la durée prévue', async () => {
    const { service, exam } = setup({ end_date: new Date(Date.now() + 10 * minute) });

    const result = await service.start('e1', student);

    expect(result.expected_end_time).toEqual(exam.end_date);
  });

  it('reprend la session en cours sans changer l\'heure de fin', async () => {
    const expected_end_time = new Date(Date.now() + 5 * minute);
    const { service, create } = setup({ sessions: [{ id: 'old', status: 'IN_PROGRESS', expected_end_time }] });

    const result = await service.start('e1', student);

    expect(result).toMatchObject({ sessionId: 'old', expected_end_time });
    expect(create).not.toHaveBeenCalled();
  });

  it('clôture une session expirée avant d\'en créer une nouvelle', async () => {
    const expected_end_time = new Date(Date.now() - minute);
    const { service, update } = setup({ sessions: [{ id: 'old', status: 'IN_PROGRESS', expected_end_time }] });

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
      new Prisma.PrismaClientKnownRequestError('', { code: 'P2002', clientVersion: '7' }),
    );

    await expect(service.start('e1', student)).rejects.toThrow(ConflictException);
  });
});
