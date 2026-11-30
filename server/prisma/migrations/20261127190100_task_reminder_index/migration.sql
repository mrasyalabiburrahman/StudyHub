-- Index for the reminder scheduler query.
CREATE INDEX "Task_is_completed_due_date_idx" ON "Task"("is_completed", "due_date");
