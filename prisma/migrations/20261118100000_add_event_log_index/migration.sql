-- CreateIndex
CREATE INDEX "event_log_session_id_timestamp_idx" ON "event_log"("session_id", "timestamp");
