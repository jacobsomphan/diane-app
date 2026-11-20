import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Gestion des examens (e2e)', () => {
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
      class: { findFirst: async () => ({ id: 'c1' }) },
      exam: {
        create: async () => ({ id: 'e1' }),
        findUnique: async () => ({
          id: 'e1',
          class: { students: [{ id: 't1' }] },
        }),
      },
      examConfiguration: { upsert: async () => ({ exam_id: 'e1' }) },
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

  const bearer = (userId: string) =>
    `Bearer ${app.get(JwtService).sign({ sub: userId })}`;

  const exam = {
    class_id: 'c1',
    name: 'Examen',
    start_date: '2027-01-10T09:00:00.000Z',
    end_date: '2027-01-10T12:00:00.000Z',
    duration_minutes: 60,
  };

  const config = {
    blocked_sites: ['chatgpt.com'],
    allowed_apps: ['VS Code'],
    server_exception_url: 'http://localhost:3000',
  };

  const createExam = (userId: string, body: object) =>
    request(app.getHttpServer())
      .post('/exams')
      .set('Authorization', bearer(userId))
      .send(body);

  const setConfig = (userId: string, body: object) =>
    request(app.getHttpServer())
      .put('/exams/e1/config')
      .set('Authorization', bearer(userId))
      .send(body);

  it('permet à un enseignant de créer un examen et sa configuration', async () => {
    await createExam('t1', exam).expect(201);
    await setConfig('t1', config).expect(200);
  });

  it('interdit à un étudiant de créer ou configurer un examen', async () => {
    await createExam('s1', exam).expect(403);
    await setConfig('s1', config).expect(403);
  });

  it.each([
    ['une durée nulle', { duration_minutes: 0 }],
    ['une durée en texte', { duration_minutes: '60' }],
    ['une date impossible', { start_date: '2027-02-30T09:00:00.000Z' }],
    ['trop de tentatives', { allowed_attempts: 11 }],
  ])('refuse un examen avec %s', async (_, changes) => {
    await createExam('t1', { ...exam, ...changes }).expect(400);
  });

  it.each([
    ['des sites qui ne sont pas une liste', { blocked_sites: 'chatgpt.com' }],
    ['une application vide', { allowed_apps: [''] }],
    ['une adresse invalide', { server_exception_url: 'serveur' }],
  ])('refuse une configuration avec %s', async (_, changes) => {
    await setConfig('t1', { ...config, ...changes }).expect(400);
  });
});
