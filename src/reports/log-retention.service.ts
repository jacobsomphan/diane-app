import { Injectable } from '@nestjs/common';
import { Interval, Timeout } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';

const DAY = 24 * 60 * 60 * 1000;
const DEFAULT_RETENTION_DAYS = 90;

export function getRetentionDays(): number {
    const value = process.env.LOG_RETENTION_DAYS;
    if (!value) {
        return DEFAULT_RETENTION_DAYS;
    }

    const days = Number(value);
    if (!Number.isInteger(days) || days < 1) {
        throw new Error('LOG_RETENTION_DAYS doit être un nombre entier de jours, au moins 1');
    }
    return days;
}

@Injectable()
export class LogRetentionService {
    private readonly retentionDays = getRetentionDays();

    constructor(private prisma: PrismaService) {}

    @Timeout(10000)
    @Interval(DAY)
    async deleteOldLogs() {
        const limit = new Date(Date.now() - this.retentionDays * DAY);
        const { count } = await this.prisma.eventLog.deleteMany({
            where: { session: { end_time: { lt: limit } } },
        });
        return count;
    }
}
