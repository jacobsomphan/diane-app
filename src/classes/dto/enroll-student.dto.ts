import { IsEmail } from 'class-validator';

export class EnrollStudentDto {
    @IsEmail({}, { message: 'Le courriel est invalide' })
    email!: string;
}
