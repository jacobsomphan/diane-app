import {Controller, Get, Post, Body, Param, Delete} from '@nestjs/common';
import { StudentsService } from './students.service';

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
    async createStudent(@Body() body: { name: string; email: string; password: string }) {
        return this.studentsService.createStudent(body);
    }


    @Delete(':id')
    async deleteStudent(@Param('id') id: string) {
        return this.studentsService.deleteStudent(id)
    }
}