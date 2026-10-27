export function getJwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('JWT_SECRET est manquant dans le fichier .env');
    }
    return secret;
}
