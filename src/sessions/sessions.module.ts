import { Module } from '@nestjs/common';
import { ExamsModule } from '../exams/exams.module';
import { PrismaModule } from '../prisma/prisma.module';
import { SessionsController } from './sessions.controller';
import { SessionsService } from './sessions.service';

@Module({
  imports: [PrismaModule, ExamsModule],
  controllers: [SessionsController],
  providers: [SessionsService]
})
export class SessionsModule {}
