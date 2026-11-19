import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import * as bcrypt from 'bcrypt';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Validation et rôles (e2e)', () => {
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
    ];

    const prisma = {
      examSession: { findMany: async () => [] },
      user: {
        findUnique: async ({
          where,
        }: {
          where: { id?: string; email?: string };
        }) =>
          users.find((u) => u.id === where.id || u.email === where.email) ??
          null,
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

  it('refuse une connexion sans mot de passe', () => {
    return request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'student@example.edu' })
      .expect(400);
  });

  it("refuse l'accès à /students sans jeton", () => {
    return request(app.getHttpServer()).get('/students').expect(401);
  });

  it('interdit à un étudiant de consulter la liste des étudiants', async () => {
    const token = await tokenFor('student@example.edu');
    await request(app.getHttpServer())
      .get('/students')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
  });

  it('permet à un enseignant de consulter la liste des étudiants', async () => {
    const token = await tokenFor('teacher@example.edu');
    await request(app.getHttpServer())
      .get('/students')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
  });

  it("refuse un champ inconnu à la création d'un étudiant", async () => {
    const token = await tokenFor('teacher@example.edu');
    await request(app.getHttpServer())
      .post('/students')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'A',
        email: 'a@example.edu',
        password: 'password123',
        role: 'TEACHER',
      })
      .expect(400);
  });
});
