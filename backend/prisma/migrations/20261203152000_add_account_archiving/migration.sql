-- AlterTable: Add non-destructive account archiving columns to teachers
ALTER TABLE `teachers`
  ADD COLUMN `is_archived` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `archived_at` DATETIME(3) NULL,
  ADD COLUMN `archived_by` INTEGER NULL;

-- AlterTable: Add non-destructive account archiving columns to learners
ALTER TABLE `learners`
  ADD COLUMN `is_archived` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `archived_at` DATETIME(3) NULL,
  ADD COLUMN `archived_by` INTEGER NULL;

-- CreateIndex
CREATE INDEX `teachers_is_archived_idx` ON `teachers`(`is_archived`);
CREATE INDEX `learners_is_archived_idx` ON `learners`(`is_archived`);
