import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { LogRetentionService } from './log-retention.service';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  imports: [PrismaModule],
  controllers: [ReportsController],
  providers: [ReportsService, LogRetentionService],
})
export class ReportsModule {}
