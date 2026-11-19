import { ConflictException } from '@nestjs/common';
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
});
