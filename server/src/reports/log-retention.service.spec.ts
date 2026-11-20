import { getRetentionDays, LogRetentionService } from './log-retention.service';

describe('LogRetentionService', () => {
  const day = 24 * 60 * 60 * 1000;

  afterEach(() => {
    delete process.env.LOG_RETENTION_DAYS;
  });

  it.each([
    [undefined, 90],
    ['30', 30],
  ])(
    'conserve les journaux le nombre de jours voulu (%s)',
    async (value, days) => {
      if (value) {
        process.env.LOG_RETENTION_DAYS = value;
      }
      const deleteMany = jest.fn().mockResolvedValue({ count: 2 });
      const service = new LogRetentionService({
        eventLog: { deleteMany },
      } as never);

      await expect(service.deleteOldLogs()).resolves.toBe(2);

      const limit = deleteMany.mock.calls[0][0].where.session.end_time
        .lt as Date;
      expect(Math.abs(Date.now() - days * day - limit.getTime())).toBeLessThan(
        1000,
      );
    },
  );

  it.each(['0', '-5', '1.5', 'abc'])('refuse la valeur %s', (value) => {
    process.env.LOG_RETENTION_DAYS = value;

    expect(() => getRetentionDays()).toThrow('LOG_RETENTION_DAYS');
  });
});
