import { Body, Controller, Delete, Get, Param, Post, Request } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { Roles } from '../auth/decorators/roles.decorator';
import { ClassesService } from './classes.service';
import { CreateClassDto } from './dto/create-class.dto';
import { EnrollStudentDto } from './dto/enroll-student.dto';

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

    @Roles('TEACHER')
    @Post()
    async createClass(@Body() body: CreateClassDto, @Request() req: { user: AuthUser }) {
        return this.classesService.createClass(body, req.user);
    }

    @Roles('TEACHER')
    @Post(':classId/students')
    async enrollStudent(
        @Param('classId') classId: string,
        @Body() body: EnrollStudentDto,
        @Request() req: { user: AuthUser },
    ) {
        return this.classesService.enrollStudent(classId, body.email, req.user);
    }

    @Roles('TEACHER')
    @Delete(':classId/students/:studentId')
    async removeStudent(
        @Param('classId') classId: string,
        @Param('studentId') studentId: string,
        @Request() req: { user: AuthUser },
    ) {
        return this.classesService.removeStudent(classId, studentId, req.user);
    }
}
