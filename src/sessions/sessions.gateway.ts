import { JwtService } from '@nestjs/jwt';
import { OnGatewayConnection, OnGatewayInit, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';

@WebSocketGateway()
export class SessionsGateway implements OnGatewayInit, OnGatewayConnection {
    @WebSocketServer()
    private server!: Server;

    constructor(private jwtService: JwtService) {}

    afterInit(server: Server) {
        server.use(async (socket, next) => {
            try {
                const payload = await this.jwtService.verifyAsync<JwtPayload>(socket.handshake.auth.token);
                socket.data.userId = payload.sub;
                next();
            } catch {
                next(new Error('Jeton invalide'));
            }
        });
    }

    async handleConnection(client: Socket) {
        await client.join(client.data.userId);
    }

    notifyExpired(userId: string, sessionId: string, end_time: Date) {
        this.server.to(userId).emit('session:expired', { sessionId, end_time });
    }
}
