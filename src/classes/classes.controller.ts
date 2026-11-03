import { Controller, Get, Param, Request } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { ClassesService } from './classes.service';

@Controller('classes')
export class ClassesController {
    constructor(private readonly classesService: ClassesService) {}

    @Get()
    async getClasses(@Request() req: { user: AuthUser }) {
        return this.classesService.getClasses(req.user);
    }

    @Get(':classId/exams')
    async getExams(@Param('classId') classId: string, @Request() req: { user: AuthUser }) {
        return this.classesService.getExams(classId, req.user);
    }
}
