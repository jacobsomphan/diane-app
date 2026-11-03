import { ForbiddenException } from '@nestjs/common';
import { ClassesService } from './classes.service';

describe('ClassesService', () => {
  const student = { id: 's1', name: 'A', email: 'a@example.edu', role: 'STUDENT' as const };
  const teacher = { ...student, id: 't1', role: 'TEACHER' as const };

  const setup = (membership: object | null) => {
    const prisma = {
      class: { findFirst: jest.fn().mockResolvedValue(membership), findMany: jest.fn().mockResolvedValue([]) },
      exam: { findMany: jest.fn().mockResolvedValue([]) },
    };
    return { prisma, service: new ClassesService(prisma as never) };
  };

  it('retourne seulement les classes de l\'utilisateur', async () => {
    const { prisma, service } = setup(null);
    await service.getClasses(student);

    expect(prisma.class.findMany.mock.calls[0][0].where).toEqual({ students: { some: { id: 's1' } } });
  });

  it('refuse les examens d\'une classe où l\'utilisateur n\'est pas inscrit', async () => {
    const { prisma, service } = setup(null);

    await expect(service.getExams('c1', student)).rejects.toThrow(ForbiddenException);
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

    expect(prisma.exam.findMany.mock.calls[0][0].where).toEqual({ class_id: 'c1' });
  });
});
