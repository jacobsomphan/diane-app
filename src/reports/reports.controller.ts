import { Controller, Get, Param, Request } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { Roles } from '../auth/decorators/roles.decorator';
import { ReportsService } from './reports.service';

@Roles('TEACHER')
@Controller()
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('exams/:examId/report')
  async getReport(
    @Param('examId') examId: string,
    @Request() req: { user: AuthUser },
  ) {
    return this.reportsService.getReport(examId, req.user);
  }

  @Get('sessions/:sessionId/logs')
  async getSessionLogs(
    @Param('sessionId') sessionId: string,
    @Request() req: { user: AuthUser },
  ) {
    return this.reportsService.getSessionLogs(sessionId, req.user);
  }
}
