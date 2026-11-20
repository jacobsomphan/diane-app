-- AlterTable
ALTER TABLE "exam_session" ADD COLUMN     "expected_end_time" TIMESTAMP(3),
ADD COLUMN     "session_token" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "exam_session_one_in_progress_key" ON "exam_session"("exam_id", "student_id") WHERE "status" = 'IN_PROGRESS';
