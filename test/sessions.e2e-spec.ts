import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import * as bcrypt from 'bcrypt';
import { hashToken } from './../src/sessions/sessions.service';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Sessions d\'examen (e2e)', () => {
  let app: INestApplication<App>;
  let users: { id: string; name: string; email: string; password: string; role: string }[];

  beforeAll(async () => {
    const password = await bcrypt.hash('password123', 4);
    users = [
      { id: 's1', name: 'Student', email: 'student@example.edu', password, role: 'STUDENT' },
      { id: 't1', name: 'Teacher', email: 'teacher@example.edu', password, role: 'TEACHER' },
    ];

    const prisma = {
      user: {
        findUnique: async ({ where }: { where: { id?: string; email?: string } }) =>
          users.find((u) => u.id === where.id || u.email === where.email) ?? null,
      },
      examSession: {
        findUnique: async () => ({
          id: 'x1',
          student_id: 's1',
          status: 'IN_PROGRESS',
          session_token: hashToken('jeton'),
          expected_end_time: new Date(Date.now() + 60000),
        }),
        update: async () => ({}),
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

  const tokenFor = async (email: string) => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'password123' })
      .expect(200);
    return response.body.access_token as string;
  };

  const heartbeat = (token: string, sessionToken: string) =>
    request(app.getHttpServer())
      .post('/sessions/x1/heartbeat')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Session-Token', sessionToken);

  it('refuse un signal de présence sans connexion', () => {
    return request(app.getHttpServer()).post('/sessions/x1/heartbeat').expect(401);
  });

  it('interdit à un enseignant de démarrer une session', async () => {
    const token = await tokenFor('teacher@example.edu');
    await request(app.getHttpServer())
      .post('/exams/e1/sessions')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
  });

  it('refuse un mauvais jeton de session', async () => {
    await heartbeat(await tokenFor('student@example.edu'), 'autre').expect(403);
  });

  it('accepte le signal de présence du bon étudiant', async () => {
    await heartbeat(await tokenFor('student@example.edu'), 'jeton').expect(200);
  });
});
