import { Body, Controller, Get, Headers, HttpCode, Param, Post, Request } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateLogsDto } from './dto/create-logs.dto';
import { SessionsService } from './sessions.service';

@Controller()
export class SessionsController {
    constructor(private readonly sessionsService: SessionsService) {}

    @Get('sessions/current')
    async current(@Request() req: { user: AuthUser }) {
        return this.sessionsService.current(req.user);
    }

    @Roles('STUDENT', 'TEACHER')
    @Post('exams/:examId/sessions')
    async start(@Param('examId') examId: string, @Request() req: { user: AuthUser }) {
        return this.sessionsService.start(examId, req.user);
    }

    @Roles('STUDENT', 'TEACHER')
    @HttpCode(200)
    @Post('sessions/:sessionId/heartbeat')
    async heartbeat(
        @Param('sessionId') sessionId: string,
        @Headers('x-session-token') token: string | undefined,
        @Request() req: { user: AuthUser },
    ) {
        return this.sessionsService.heartbeat(sessionId, token, req.user);
    }

    @Roles('STUDENT', 'TEACHER')
    @HttpCode(200)
    @Post('sessions/:sessionId/end')
    async end(
        @Param('sessionId') sessionId: string,
        @Headers('x-session-token') token: string | undefined,
        @Request() req: { user: AuthUser },
    ) {
        return this.sessionsService.end(sessionId, token, req.user);
    }

    @Roles('STUDENT', 'TEACHER')
    @Post('sessions/:sessionId/logs')
    async addLogs(
        @Param('sessionId') sessionId: string,
        @Headers('x-session-token') token: string | undefined,
        @Body() body: CreateLogsDto,
        @Request() req: { user: AuthUser },
    ) {
        return this.sessionsService.addLogs(sessionId, token, req.user, body.events);
    }
}
