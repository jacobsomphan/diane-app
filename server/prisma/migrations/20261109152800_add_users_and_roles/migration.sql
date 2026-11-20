-- CreateEnum
CREATE TYPE "role" AS ENUM ('STUDENT', 'TEACHER');

-- DropForeignKey
ALTER TABLE "exam_session" DROP CONSTRAINT "exam_session_student_id_fkey";

-- DropForeignKey
ALTER TABLE "_student_class" DROP CONSTRAINT "_student_class_A_fkey";

-- DropForeignKey
ALTER TABLE "_student_class" DROP CONSTRAINT "_student_class_B_fkey";

-- DropTable
DROP TABLE "student";

-- DropTable
DROP TABLE "_student_class";

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" "role" NOT NULL DEFAULT 'STUDENT',

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_user_class" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_user_class_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "_user_class_B_index" ON "_user_class"("B");

-- AddForeignKey
ALTER TABLE "exam_session" ADD CONSTRAINT "exam_session_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_user_class" ADD CONSTRAINT "_user_class_A_fkey" FOREIGN KEY ("A") REFERENCES "class"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_user_class" ADD CONSTRAINT "_user_class_B_fkey" FOREIGN KEY ("B") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
