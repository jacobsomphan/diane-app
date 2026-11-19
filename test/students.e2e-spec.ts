import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Suppression des étudiants (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const prisma = {
      user: {
        findUnique: async () => ({ id: 't1', role: 'TEACHER' }),
        findFirst: async ({ where }: { where: { id: string } }) => ({
          id: where.id,
          classes: where.id === 'autre' ? [{ id: 'c9' }] : [],
          sessions: [],
        }),
        delete: async () => ({ id: 's1' }),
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

  const remove = (id: string) =>
    request(app.getHttpServer())
      .delete(`/students/${id}`)
      .set(
        'Authorization',
        `Bearer ${app.get(JwtService).sign({ sub: 't1' })}`,
      );

  it('permet de supprimer un étudiant sans autre classe', async () => {
    await remove('s1').expect(200);
  });

  it("refuse de supprimer l'étudiant d'un autre enseignant", async () => {
    await remove('autre').expect(403);
  });
});
