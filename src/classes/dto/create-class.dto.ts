import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateClassDto {
    @IsString({ message: 'Le nom est requis' })
    @IsNotEmpty({ message: 'Le nom est requis' })
    @MaxLength(100, { message: 'Le nom ne peut pas dépasser 100 caractères' })
    name!: string;

    @IsString({ message: 'La session est requise' })
    @IsNotEmpty({ message: 'La session est requise' })
    @MaxLength(50, { message: 'La session ne peut pas dépasser 50 caractères' })
    term_session!: string;
}
