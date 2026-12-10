-- AlterTable: Add venue and als_level to schedules, and set privacy-safe default for activity_type
ALTER TABLE `schedules`
  ADD COLUMN `venue` VARCHAR(255) NULL,
  ADD COLUMN `als_level` VARCHAR(50) NULL,
  MODIFY `activity_type` VARCHAR(100) NOT NULL DEFAULT 'General Schedule';

-- AlterTable: Add schedule_id and attendance_type to attendance
ALTER TABLE `attendance`
  ADD COLUMN `schedule_id` INTEGER NULL,
  ADD COLUMN `attendance_type` VARCHAR(30) NOT NULL DEFAULT 'MANUAL';

-- CreateIndex: Ensure learner_id remains indexed before dropping the old unique index
CREATE INDEX `attendance_learner_id_session_date_idx` ON `attendance`(`learner_id`, `session_date`);

-- DropIndex: Allow multiple distinct Learning Sessions on the same date for a learner
DROP INDEX `attendance_learner_id_session_date_key` ON `attendance`;

-- CreateIndex
CREATE INDEX `attendance_schedule_id_idx` ON `attendance`(`schedule_id`);

-- CreateIndex: Prevent duplicate attendance records for the same learner and Learning Session
CREATE UNIQUE INDEX `attendance_learner_id_schedule_id_key` ON `attendance`(`learner_id`, `schedule_id`);

-- AddForeignKey: Link scheduled attendance to schedules with Restrict to preserve historical attendance
ALTER TABLE `attendance`
  ADD CONSTRAINT `attendance_schedule_id_fkey`
  FOREIGN KEY (`schedule_id`) REFERENCES `schedules`(`id`)
  ON DELETE RESTRICT ON UPDATE CASCADE;
