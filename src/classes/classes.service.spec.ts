import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ClassesService } from './classes.service';

describe('ClassesService', () => {
  const student = {
    id: 's1',
    name: 'A',
    email: 'a@example.edu',
    role: 'STUDENT' as const,
  };
  const teacher = { ...student, id: 't1', role: 'TEACHER' as const };

  const setup = (membership: object | null) => {
    const prisma = {
      class: {
        findFirst: jest.fn().mockResolvedValue(membership),
        findMany: jest.fn().mockResolvedValue([]),
      },
      exam: { findMany: jest.fn().mockResolvedValue([]) },
    };
    return { prisma, service: new ClassesService(prisma as never) };
  };

  it("retourne seulement les classes de l'utilisateur", async () => {
    const { prisma, service } = setup(null);
    await service.getClasses(student);

    expect(prisma.class.findMany.mock.calls[0][0].where).toEqual({
      students: { some: { id: 's1' } },
    });
  });

  it("refuse les examens d'une classe où l'utilisateur n'est pas inscrit", async () => {
    const { prisma, service } = setup(null);

    await expect(service.getExams('c1', student)).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.exam.findMany).not.toHaveBeenCalled();
  });

  it('montre à un étudiant seulement les examens en cours', async () => {
    const { prisma, service } = setup({ id: 'c1' });
    await service.getExams('c1', student);

    const { where } = prisma.exam.findMany.mock.calls[0][0];
    expect(where.start_date.lte).toBeInstanceOf(Date);
    expect(where.end_date.gt).toBeInstanceOf(Date);
  });

  it('montre à un enseignant tous les examens de sa classe', async () => {
    const { prisma, service } = setup({ id: 'c1' });
    await service.getExams('c1', teacher);

    expect(prisma.exam.findMany.mock.calls[0][0].where).toEqual({
      class_id: 'c1',
    });
  });

  const enrollment = (membership: object | null, found: object | null) => {
    const update = jest.fn().mockResolvedValue({});
    const create = jest.fn().mockResolvedValue({ id: 'c2' });
    const service = new ClassesService({
      class: {
        findFirst: jest.fn().mockResolvedValue(membership),
        update,
        create,
      },
      user: { findFirst: jest.fn().mockResolvedValue(found) },
    } as never);
    return { service, update, create };
  };

  const found = {
    id: 's2',
    name: 'B',
    email: 'b@example.edu',
    classes: [] as object[],
  };

  it("inscrit l'enseignant à la classe qu'il crée", async () => {
    const { service, create } = enrollment(null, null);

    await service.createClass(
      { name: 'Réseautique', term_session: 'Hiver 2027' },
      teacher,
    );

    expect(create.mock.calls[0][0].data.students).toEqual({
      connect: { id: 't1' },
    });
  });

  it('inscrit un étudiant à la classe', async () => {
    const { service, update } = enrollment({ id: 'c1' }, found);

    await expect(
      service.enrollStudent('c1', 'b@example.edu', teacher),
    ).resolves.toMatchObject({ class_id: 'c1' });
    expect(update).toHaveBeenCalledWith({
      where: { id: 'c1' },
      data: { students: { connect: { id: 's2' } } },
    });
  });

  it.each([
    ["dans la classe d'un autre enseignant", null, found, ForbiddenException],
    ["d'un étudiant introuvable", { id: 'c1' }, null, NotFoundException],
    [
      'déjà faite',
      { id: 'c1' },
      { ...found, classes: [{ id: 'c1' }] },
      ConflictException,
    ],
  ])('refuse une inscription %s', async (_, membership, student, error) => {
    const { service, update } = enrollment(membership, student);

    await expect(
      service.enrollStudent('c1', 'b@example.edu', teacher),
    ).rejects.toThrow(error);
    expect(update).not.toHaveBeenCalled();
  });

  const enrolled = { ...found, sessions: [] as object[] };

  it('retire un étudiant de la classe', async () => {
    const { service, update } = enrollment({ id: 'c1' }, enrolled);

    await expect(
      service.removeStudent('c1', 's2', teacher),
    ).resolves.toMatchObject({ class_id: 'c1' });
    expect(update).toHaveBeenCalledWith({
      where: { id: 'c1' },
      data: { students: { disconnect: { id: 's2' } } },
    });
  });

  it.each([
    [
      "dans la classe d'un autre enseignant",
      null,
      enrolled,
      ForbiddenException,
    ],
    [
      "d'un étudiant qui n'est pas inscrit",
      { id: 'c1' },
      null,
      NotFoundException,
    ],
    [
      'pendant un examen',
      { id: 'c1' },
      { ...enrolled, sessions: [{ id: 'x1' }] },
      ConflictException,
    ],
  ])('refuse un retrait %s', async (_, membership, student, error) => {
    const { service, update } = enrollment(membership, student);

    await expect(service.removeStudent('c1', 's2', teacher)).rejects.toThrow(
      error,
    );
    expect(update).not.toHaveBeenCalled();
  });
});
