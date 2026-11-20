import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import * as bcrypt from 'bcrypt';
import { hashToken } from './../src/sessions/sessions.service';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe("Sessions d'examen (e2e)", () => {
  let app: INestApplication<App>;
  let users: {
    id: string;
    name: string;
    email: string;
    password: string;
    role: string;
  }[];

  beforeAll(async () => {
    const password = await bcrypt.hash('password123', 4);
    users = [
      {
        id: 's1',
        name: 'Student',
        email: 'student@example.edu',
        password,
        role: 'STUDENT',
      },
      {
        id: 't1',
        name: 'Teacher',
        email: 'teacher@example.edu',
        password,
        role: 'TEACHER',
      },
      {
        id: 't2',
        name: 'Other',
        email: 'other@example.edu',
        password,
        role: 'TEACHER',
      },
    ];

    const prisma = {
      user: {
        findUnique: async ({
          where,
        }: {
          where: { id?: string; email?: string };
        }) =>
          users.find((u) => u.id === where.id || u.email === where.email) ??
          null,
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
          start_date: new Date(Date.now() - 60000),
          end_date: new Date(Date.now() + 60000),
          duration_minutes: 30,
          allowed_attempts: 1,
          configuration: {},
          class: {
            students:
              include.class.select.students.where.id === 't2'
                ? []
                : [{ id: 't1' }],
          },
          sessions: [],
        }),
      },
      eventLog: {
        createMany: async ({ data }: { data: unknown[] }) => ({
          count: data.length,
        }),
      },
      examSession: {
        create: async () => ({ id: 'x2' }),
        findUnique: async () => ({
          id: 'x1',
          student_id: 's1',
          status: 'IN_PROGRESS',
          session_token: hashToken('jeton'),
          end_time: null,
          expected_end_time: new Date(Date.now() + 60000),
        }),
        update: async () => ({}),
        findMany: async () => [],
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
    return request(app.getHttpServer())
      .post('/sessions/x1/heartbeat')
      .expect(401);
  });

  const start = (token: string) =>
    request(app.getHttpServer())
      .post('/exams/e1/sessions')
      .set('Authorization', `Bearer ${token}`);

  it("permet à un enseignant de tester l'examen de sa classe", async () => {
    await start(await tokenFor('teacher@example.edu')).expect(201);
  });

  it("refuse l'enseignant d'une autre classe", async () => {
    await start(await tokenFor('other@example.edu')).expect(403);
  });

  it('refuse un mauvais jeton de session', async () => {
    await heartbeat(await tokenFor('student@example.edu'), 'autre').expect(403);
  });

  it('accepte le signal de présence du bon étudiant', async () => {
    await heartbeat(await tokenFor('student@example.edu'), 'jeton').expect(200);
  });

  const sendLogs = async (event: object) => {
    const token = await tokenFor('student@example.edu');
    return request(app.getHttpServer())
      .post('/sessions/x1/logs')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Session-Token', 'jeton')
      .send({ events: [{ timestamp: new Date().toISOString(), ...event }] });
  };

  it("accepte un lot d'événements valide", async () => {
    const response = await sendLogs({
      type: 'app_launch',
      detail: { processName: 'a.exe' },
    });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ count: 1 });
  });

  it.each([
    ['un type inconnu', { type: 'autre', detail: {} }],
    [
      'un détail incomplet',
      { type: 'app_focus', detail: { processName: 'a.exe' } },
    ],
    [
      'un champ en trop',
      { type: 'app_launch', detail: { processName: 'a.exe', autre: 'x' } },
    ],
    [
      'un champ inconnu',
      { type: 'app_launch', detail: { processName: 'a.exe' }, autre: 'x' },
    ],
  ])('refuse un événement avec %s', async (_, event) => {
    const response = await sendLogs(event);

    expect(response.status).toBe(400);
  });
});
