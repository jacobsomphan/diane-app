import { Type } from 'class-transformer';
import {
    ArrayMaxSize,
    ArrayNotEmpty,
    IsArray,
    IsIn,
    IsISO8601,
    registerDecorator,
    ValidateNested,
    ValidationArguments,
} from 'class-validator';

type Check = (value: unknown) => boolean;

const text: Check = (value) => typeof value === 'string' && value.length > 0 && value.length <= 2000;
const seconds: Check = (value) => Number.isInteger(value) && (value as number) >= 0;

export const EVENT_FIELDS: Record<string, Record<string, Check>> = {
    app_focus: { processName: text, durationSeconds: seconds },
    app_launch: { processName: text },
    blocked_site_attempt: { url: text, browser: text },
};

function IsEventDetail() {
    return (target: object, propertyName: string) =>
        registerDecorator({
            name: 'isEventDetail',
            target: target.constructor,
            propertyName,
            options: { message: 'detail ne correspond pas au type d\'événement' },
            validator: {
                validate(detail: unknown, args: ValidationArguments) {
                    const fields = EVENT_FIELDS[(args.object as LogEventDto).type];
                    if (!fields || typeof detail !== 'object' || detail === null || Array.isArray(detail)) {
                        return false;
                    }
                    const values = detail as Record<string, unknown>;
                    return (
                        Object.keys(values).length === Object.keys(fields).length &&
                        Object.entries(fields).every(([name, check]) => check(values[name]))
                    );
                },
            },
        });
}

export class LogEventDto {
    @IsIn(Object.keys(EVENT_FIELDS))
    type!: string;

    @IsISO8601()
    timestamp!: string;

    @IsEventDetail()
    detail!: Record<string, string | number>;
}

export class CreateLogsDto {
    @IsArray()
    @ArrayNotEmpty()
    @ArrayMaxSize(100)
    @ValidateNested({ each: true })
    @Type(() => LogEventDto)
    events!: LogEventDto[];
}
