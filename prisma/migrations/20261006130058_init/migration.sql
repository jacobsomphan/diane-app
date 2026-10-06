-- CreateEnum
CREATE TYPE "StatutSession" AS ENUM ('NON_DEMARRE', 'EN_COURS', 'TERMINE');

-- CreateTable
CREATE TABLE "Etudiant" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "courriel" TEXT NOT NULL,
    "motDePasse" TEXT NOT NULL,

    CONSTRAINT "Etudiant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Classe" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "sessionTrimestre" TEXT NOT NULL,

    CONSTRAINT "Classe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Examen" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "dateDebut" TIMESTAMP(3) NOT NULL,
    "dateFin" TIMESTAMP(3) NOT NULL,
    "dureeMinutes" INTEGER NOT NULL,
    "tentativesAutorisees" INTEGER NOT NULL DEFAULT 1,
    "classeId" TEXT NOT NULL,

    CONSTRAINT "Examen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConfigurationExamen" (
    "id" TEXT NOT NULL,
    "sitesBloques" JSONB NOT NULL,
    "applicationsAutorisees" JSONB NOT NULL,
    "serveurException" TEXT NOT NULL,
    "examenId" TEXT NOT NULL,

    CONSTRAINT "ConfigurationExamen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SessionExamen" (
    "id" TEXT NOT NULL,
    "statut" "StatutSession" NOT NULL DEFAULT 'NON_DEMARRE',
    "horodatageDebut" TIMESTAMP(3),
    "horodatageFin" TIMESTAMP(3),
    "dernierHeartbeat" TIMESTAMP(3),
    "examenId" TEXT NOT NULL,
    "etudiantId" TEXT NOT NULL,

    CONSTRAINT "SessionExamen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LogEvenement" (
    "id" TEXT NOT NULL,
    "horodatage" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "type" TEXT NOT NULL,
    "detail" JSONB NOT NULL,
    "sessionId" TEXT NOT NULL,

    CONSTRAINT "LogEvenement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_EtudiantClasse" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_EtudiantClasse_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "Etudiant_courriel_key" ON "Etudiant"("courriel");

-- CreateIndex
CREATE UNIQUE INDEX "ConfigurationExamen_examenId_key" ON "ConfigurationExamen"("examenId");

-- CreateIndex
CREATE INDEX "LogEvenement_sessionId_horodatage_idx" ON "LogEvenement"("sessionId", "horodatage");

-- CreateIndex
CREATE INDEX "_EtudiantClasse_B_index" ON "_EtudiantClasse"("B");

-- AddForeignKey
ALTER TABLE "Examen" ADD CONSTRAINT "Examen_classeId_fkey" FOREIGN KEY ("classeId") REFERENCES "Classe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConfigurationExamen" ADD CONSTRAINT "ConfigurationExamen_examenId_fkey" FOREIGN KEY ("examenId") REFERENCES "Examen"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionExamen" ADD CONSTRAINT "SessionExamen_examenId_fkey" FOREIGN KEY ("examenId") REFERENCES "Examen"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionExamen" ADD CONSTRAINT "SessionExamen_etudiantId_fkey" FOREIGN KEY ("etudiantId") REFERENCES "Etudiant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LogEvenement" ADD CONSTRAINT "LogEvenement_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "SessionExamen"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_EtudiantClasse" ADD CONSTRAINT "_EtudiantClasse_A_fkey" FOREIGN KEY ("A") REFERENCES "Classe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_EtudiantClasse" ADD CONSTRAINT "_EtudiantClasse_B_fkey" FOREIGN KEY ("B") REFERENCES "Etudiant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
