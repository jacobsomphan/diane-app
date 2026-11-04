import { Controller, Get, Param, Request } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { ExamsService } from './exams.service';

@Controller('exams')
export class ExamsController {
    constructor(private readonly examsService: ExamsService) {}

    @Get(':examId/config')
    async getConfiguration(@Param('examId') examId: string, @Request() req: { user: AuthUser }) {
        return this.examsService.getConfiguration(examId, req.user);
    }
}
