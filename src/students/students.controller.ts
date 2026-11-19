import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  Request,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { StudentsService } from './students.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { Roles } from '../auth/decorators/roles.decorator';

@Roles('TEACHER')
@Controller('students')
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Get()
  async getAllStudents() {
    return this.studentsService.getAllStudents();
  }

  @Get(':id')
  async getStudentById(@Param('id') id: string) {
    return this.studentsService.getStudentById(id);
  }

  @Post()
  async createStudent(@Body() body: CreateStudentDto) {
    return this.studentsService.createStudent(body);
  }

  @Delete(':id')
  async deleteStudent(
    @Param('id') id: string,
    @Request() req: { user: AuthUser },
  ) {
    return this.studentsService.deleteStudent(id, req.user);
  }
}
