import { ArrayMaxSize, IsArray, IsNotEmpty, IsString, IsUrl, MaxLength } from 'class-validator';

export class SetConfigurationDto {
    @IsArray({ message: 'La liste des sites bloqués est requise' })
    @ArrayMaxSize(200)
    @IsString({ each: true })
    @IsNotEmpty({ each: true })
    @MaxLength(200, { each: true })
    blocked_sites!: string[];

    @IsArray({ message: 'La liste des applications autorisées est requise' })
    @ArrayMaxSize(200)
    @IsString({ each: true })
    @IsNotEmpty({ each: true })
    @MaxLength(200, { each: true })
    allowed_apps!: string[];

    @IsUrl(
        { protocols: ['http', 'https'], require_protocol: true, require_tld: false },
        { message: 'L\'adresse du serveur est invalide' },
    )
    server_exception_url!: string;
}
