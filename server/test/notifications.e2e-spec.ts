import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { io, Socket } from 'socket.io-client';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';
import { SessionsService } from './../src/sessions/sessions.service';

describe("Notifications de fin d'examen (e2e)", () => {
  let app: INestApplication;
  let address: string;
  const sockets: Socket[] = [];
  const end_time = new Date(Date.now() - 1000);

  beforeAll(async () => {
    const prisma = {
      examSession: {
        findMany: async () => [
          { id: 'x1', student_id: 's1', expected_end_time: end_time },
        ],
        updateMany: async () => ({ count: 1 }),
      },
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.listen(0, '127.0.0.1');
    address = await app.getUrl();
  });

  afterAll(async () => {
    sockets.forEach((socket) => socket.close());
    await app.close();
  });

  const connect = (token: string) => {
    const socket = io(address, {
      auth: { token },
      transports: ['websocket'],
      reconnection: false,
    });
    sockets.push(socket);
    return socket;
  };

  const tokenFor = (sub: string) => app.get(JwtService).sign({ sub });

  const received = (socket: Socket, event: string) =>
    new Promise((resolve) => socket.once(event, resolve));

  it('refuse une connexion avec un jeton invalide', async () => {
    const error = await received(connect('mauvais'), 'connect_error');

    expect(error).toMatchObject({ message: 'Jeton invalide' });
  });

  it("avertit seulement l'étudiant concerné", async () => {
    const owner = connect(tokenFor('s1'));
    const other = connect(tokenFor('s2'));
    await Promise.all([received(owner, 'connect'), received(other, 'connect')]);
    const otherEvent = jest.fn();
    other.on('session:expired', otherEvent);

    const notification = received(owner, 'session:expired');
    await app.get(SessionsService).closeExpired();

    await expect(notification).resolves.toEqual({
      sessionId: 'x1',
      end_time: end_time.toISOString(),
    });
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(otherEvent).not.toHaveBeenCalled();
  });
});
