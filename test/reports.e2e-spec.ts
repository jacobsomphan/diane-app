import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Rapports (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const users = [
      { id: 's1', role: 'STUDENT' },
      { id: 't1', role: 'TEACHER' },
      { id: 't2', role: 'TEACHER' },
    ];

    const prisma = {
      user: {
        findUnique: async ({ where }: { where: { id: string } }) =>
          users.find((u) => u.id === where.id) ?? null,
      },
      exam: {
        findUnique: async ({
          include,
        }: {
          include: {
            class: { select: { students: { where: { id: string } } } };
          };
        }) => ({
          id: 'e1',
          name: 'Examen',
          configuration: null,
          class: {
            students:
              include.class.select.students.where.id === 't1'
                ? [{ id: 't1' }]
                : [],
          },
          sessions: [],
        }),
      },
      examSession: { findMany: async () => [] },
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const report = (userId: string) =>
    request(app.getHttpServer())
      .get('/exams/e1/report')
      .set(
        'Authorization',
        `Bearer ${app.get(JwtService).sign({ sub: userId })}`,
      );

  it("permet à l'enseignant de la classe de voir le rapport", async () => {
    const response = await report('t1').expect(200);

    expect(response.body).toEqual({
      exam_id: 'e1',
      name: 'Examen',
      sessions: [],
    });
  });

  it("refuse l'enseignant d'une autre classe", async () => {
    await report('t2').expect(403);
  });

  it('refuse un étudiant', async () => {
    await report('s1').expect(403);
  });
});
