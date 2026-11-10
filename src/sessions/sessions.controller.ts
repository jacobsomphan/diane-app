import { Controller, Param, Post, Request } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { Roles } from '../auth/decorators/roles.decorator';
import { SessionsService } from './sessions.service';

@Controller()
export class SessionsController {
    constructor(private readonly sessionsService: SessionsService) {}

    @Roles('STUDENT')
    @Post('exams/:examId/sessions')
    async start(@Param('examId') examId: string, @Request() req: { user: AuthUser }) {
        return this.sessionsService.start(examId, req.user);
    }
}
