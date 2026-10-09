import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { AuthController } from './auth/auth.controller';
import { StudentsService } from './students/students.service';
import { ExamsModule } from './exams/exams.module';
import { StudentsModule } from './students/students.module';

@Module({
  imports: [PrismaModule, AuthModule, StudentsModule, ExamsModule],
  controllers: [AppController, AuthController],
  providers: [AppService, StudentsService],
})
export class AppModule {}
