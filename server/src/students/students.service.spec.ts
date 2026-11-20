import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { StudentsService } from './students.service';
import { PrismaService } from '../prisma/prisma.service';

describe('StudentsService', () => {
  let service: StudentsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [StudentsService, { provide: PrismaService, useValue: {} }],
    }).compile();

    service = module.get<StudentsService>(StudentsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('refuse un courriel déjà utilisé', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({ id: '1' }),
        create: jest.fn(),
      },
    };
    const students = new StudentsService(prisma as never);

    await expect(
      students.createStudent({
        name: 'A',
        email: 'a@example.edu',
        password: 'password123',
      }),
    ).rejects.toThrow(ConflictException);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  const teacher = {
    id: 't1',
    name: 'P',
    email: 'p@example.edu',
    role: 'TEACHER' as const,
  };

  const session = (changes: object = {}, members = [{ id: 't1' }]) => ({
    status: 'COMPLETED',
    expected_end_time: new Date(Date.now() + 60000),
    exam: { class: { students: members } },
    ...changes,
  });

  const removal = (found: object | null) => {
    const remove = jest.fn().mockResolvedValue({ id: 's1' });
    const students = new StudentsService({
      user: {
        findFirst: jest.fn().mockResolvedValue(found),
        delete: remove,
      },
    } as never);
    return { students, remove };
  };

  it.each([
    ['sans classe', { classes: [], sessions: [] }],
    ['de ses classes seulement', { classes: [], sessions: [session()] }],
  ])('supprime un étudiant %s', async (_, found) => {
    const { students, remove } = removal(found);

    await students.deleteStudent('s1', teacher);

    expect(remove).toHaveBeenCalled();
  });

  it.each([
    ['introuvable', null, NotFoundException],
    [
      'inscrit chez un autre enseignant',
      { classes: [{ id: 'c9' }], sessions: [] },
      ForbiddenException,
    ],
    [
      'avec un historique chez un autre enseignant',
      { classes: [], sessions: [session({}, [])] },
      ForbiddenException,
    ],
    [
      'pendant un examen',
      { classes: [], sessions: [session({ status: 'IN_PROGRESS' })] },
      ConflictException,
    ],
  ])('refuse de supprimer un étudiant %s', async (_, found, error) => {
    const { students, remove } = removal(found);

    await expect(students.deleteStudent('s1', teacher)).rejects.toThrow(error);
    expect(remove).not.toHaveBeenCalled();
  });
});
