import { IsInt, IsISO8601, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class CreateExamDto {
    @IsString({ message: 'La classe est requise' })
    @IsNotEmpty({ message: 'La classe est requise' })
    class_id!: string;

    @IsString({ message: 'Le nom est requis' })
    @IsNotEmpty({ message: 'Le nom est requis' })
    @MaxLength(100, { message: 'Le nom ne peut pas dépasser 100 caractères' })
    name!: string;

    @IsISO8601({ strict: true }, { message: 'La date de début est invalide' })
    start_date!: string;

    @IsISO8601({ strict: true }, { message: 'La date de fin est invalide' })
    end_date!: string;

    @IsInt({ message: 'La durée doit être un nombre entier de minutes' })
    @Min(1, { message: 'La durée doit être d\'au moins 1 minute' })
    @Max(600, { message: 'La durée ne peut pas dépasser 600 minutes' })
    duration_minutes!: number;

    @IsOptional()
    @IsInt({ message: 'Le nombre de tentatives doit être un nombre entier' })
    @Min(1, { message: 'Il faut au moins 1 tentative' })
    @Max(10, { message: 'Le nombre de tentatives ne peut pas dépasser 10' })
    allowed_attempts?: number;
}
