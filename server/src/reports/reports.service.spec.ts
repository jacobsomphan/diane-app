import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { suspiciousApp } from './suspicious-app';

describe('ReportsService', () => {
  const teacher = {
    id: 't1',
    name: 'P',
    email: 'p@example.edu',
    role: 'TEACHER' as const,
  };
  const logs = [
    { type: 'app_focus', detail: { processName: 'vscode.exe' } },
    { type: 'app_launch', detail: { processName: 'discord.exe' } },
    { type: 'app_focus', detail: { processName: 'discord.exe' } },
    { type: 'blocked_site_attempt', detail: { url: 'chatgpt.com' } },
  ];

  const exam = (members = [{ id: 't1' }]) => ({
    id: 'e1',
    name: 'Examen',
    configuration: { allowed_apps: ['VS Code'] },
    class: { students: members },
    sessions: [{ id: 'x1', status: 'COMPLETED', student: { id: 's1' }, logs }],
  });

  const session = (members = [{ id: 't1' }]) => ({
    id: 'x1',
    status: 'COMPLETED',
    logs,
    exam: {
      configuration: { allowed_apps: ['VS Code'] },
      class: { students: members },
    },
  });

  const serviceFor = (
    examResult: object | null,
    sessionResult: object | null = null,
  ) => {
    const findExam = jest.fn().mockResolvedValue(examResult);
    const service = new ReportsService({
      exam: { findUnique: findExam },
      examSession: { findUnique: jest.fn().mockResolvedValue(sessionResult) },
    } as never);
    return { service, findExam };
  };

  it('résume les événements de chaque session', async () => {
    const { service } = serviceFor(exam());

    const report = await service.getReport('e1', teacher);

    expect(report.sessions[0].summary).toEqual({
      events: 4,
      blocked_site_attempts: 1,
      suspicious_apps: ['discord.exe'],
    });
  });

  it('exclut les sessions des enseignants', async () => {
    const { service, findExam } = serviceFor(exam());

    await service.getReport('e1', teacher);

    expect(findExam.mock.calls[0][0].include.sessions.where).toEqual({
      student: { role: 'STUDENT' },
    });
  });

  it('indique les événements suspects dans le détail', async () => {
    const { service } = serviceFor(null, session());

    const result = await service.getSessionLogs('x1', teacher);

    expect(result.events.map((event) => event.suspicious)).toEqual([
      false,
      true,
      true,
      true,
    ]);
  });

  it("refuse un enseignant d'une autre classe", async () => {
    const { service } = serviceFor(exam([]), session([]));

    await expect(service.getReport('e1', teacher)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.getSessionLogs('x1', teacher)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('signale un examen ou une session introuvable', async () => {
    const { service } = serviceFor(null);

    await expect(service.getReport('e1', teacher)).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.getSessionLogs('x1', teacher)).rejects.toThrow(
      NotFoundException,
    );
  });

  it.each([
    ['VSCode.exe', null],
    ['Eclipse.app', null],
    ['chrome.exe', 'chrome.exe'],
  ])('compare %s aux applications autorisées', (processName, expected) => {
    expect(
      suspiciousApp('app_launch', { processName }, ['VS Code', 'Eclipse']),
    ).toBe(expected);
  });
});
