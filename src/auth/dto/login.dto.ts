import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
    @IsEmail({}, { message: 'Le courriel est invalide' })
    email!: string;

    @IsString({ message: 'Le mot de passe est requis' })
    @IsNotEmpty({ message: 'Le mot de passe est requis' })
    password!: string;
}
