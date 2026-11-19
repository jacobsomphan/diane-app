import { Body, Controller, Get, Param, Post, Put, Request } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateExamDto } from './dto/create-exam.dto';
import { SetConfigurationDto } from './dto/set-configuration.dto';
import { ExamsService } from './exams.service';

@Controller('exams')
export class ExamsController {
    constructor(private readonly examsService: ExamsService) {}

    @Get(':examId/config')
    async getConfiguration(@Param('examId') examId: string, @Request() req: { user: AuthUser }) {
        return this.examsService.getConfiguration(examId, req.user);
    }

    @Roles('TEACHER')
    @Post()
    async createExam(@Body() body: CreateExamDto, @Request() req: { user: AuthUser }) {
        return this.examsService.createExam(body, req.user);
    }

    @Roles('TEACHER')
    @Put(':examId/config')
    async setConfiguration(
        @Param('examId') examId: string,
        @Body() body: SetConfigurationDto,
        @Request() req: { user: AuthUser },
    ) {
        return this.examsService.setConfiguration(examId, body, req.user);
    }
}
