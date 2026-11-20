import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Gestion des classes (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const users = [
      { id: 's1', role: 'STUDENT' },
      { id: 't1', role: 'TEACHER' },
    ];

    const prisma = {
      user: {
        findUnique: async ({ where }: { where: { id: string } }) =>
          users.find((u) => u.id === where.id) ?? null,
      },
      class: {
        create: async () => ({ id: 'c1' }),
      },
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

  const createClass = (userId: string, body: object) =>
    request(app.getHttpServer())
      .post('/classes')
      .set(
        'Authorization',
        `Bearer ${app.get(JwtService).sign({ sub: userId })}`,
      )
      .send(body);

  it('permet à un enseignant de créer une classe', async () => {
    await createClass('t1', {
      name: 'Réseautique',
      term_session: 'Hiver 2027',
    }).expect(201);
  });

  it('interdit à un étudiant de créer une classe', async () => {
    await createClass('s1', {
      name: 'Réseautique',
      term_session: 'Hiver 2027',
    }).expect(403);
  });

  it('refuse une classe sans session', async () => {
    await createClass('t1', { name: 'Réseautique' }).expect(400);
  });

  it("interdit à un étudiant de retirer quelqu'un d'une classe", async () => {
    await request(app.getHttpServer())
      .delete('/classes/c1/students/s2')
      .set('Authorization', `Bearer ${app.get(JwtService).sign({ sub: 's1' })}`)
      .expect(403);
  });
});
