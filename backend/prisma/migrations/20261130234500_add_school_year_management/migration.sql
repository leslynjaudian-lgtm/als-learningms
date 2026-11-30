-- CreateTable
CREATE TABLE `school_years` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(50) NOT NULL,
    `start_date` DATE NOT NULL,
    `end_date` DATE NOT NULL,
    `status` ENUM('UPCOMING', 'ACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'UPCOMING',
    `activated_at` DATETIME(3) NULL,
    `archived_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `school_years_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `teacher_school_year_assignments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `teacher_id` INTEGER NOT NULL,
    `school_year_id` INTEGER NOT NULL,
    `learning_center_id` INTEGER NULL,
    `als_level` VARCHAR(50) NULL,
    `assignment_start_date` DATE NULL,
    `assignment_end_date` DATE NULL,
    `assignment_status` VARCHAR(50) NOT NULL DEFAULT 'Active',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    INDEX `teacher_school_year_assignments_school_year_id_idx`(`school_year_id`),
    INDEX `teacher_school_year_assignments_learning_center_id_idx`(`learning_center_id`),
    UNIQUE INDEX `teacher_school_year_assignments_teacher_id_school_year_id_key`(`teacher_id`, `school_year_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `learner_school_year_assignments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `learner_id` INTEGER NOT NULL,
    `school_year_id` INTEGER NOT NULL,
    `learning_center_id` INTEGER NULL,
    `teacher_id` INTEGER NULL,
    `teacher_assignment_id` INTEGER NULL,
    `level` ENUM('ELEMENTARY', 'JUNIOR') NOT NULL DEFAULT 'JUNIOR',
    `continuation_status` ENUM('CONTINUING', 'PROGRAM_COMPLETER', 'TRANSFERRED', 'INACTIVE_DROPPED') NOT NULL DEFAULT 'CONTINUING',
    `remarks` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    INDEX `learner_school_year_assignments_school_year_id_idx`(`school_year_id`),
    INDEX `learner_school_year_assignments_learning_center_id_idx`(`learning_center_id`),
    INDEX `learner_school_year_assignments_teacher_id_idx`(`teacher_id`),
    UNIQUE INDEX `learner_school_year_assignments_learner_id_school_year_id_key`(`learner_id`, `school_year_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable: modules
ALTER TABLE `modules` ADD COLUMN `school_year_id` INTEGER NULL;

-- AlterTable: module_assignments
CREATE INDEX `module_assignments_module_id_idx` ON `module_assignments`(`module_id`);
DROP INDEX `module_assignments_module_id_learner_id_key` ON `module_assignments`;
ALTER TABLE `module_assignments`
    ADD COLUMN `approval_status` VARCHAR(30) NOT NULL DEFAULT 'APPROVED',
    ADD COLUMN `carried_from_assignment_id` INTEGER NULL,
    ADD COLUMN `is_carried_forward` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `school_year_id` INTEGER NULL;
CREATE INDEX `module_assignments_school_year_id_idx` ON `module_assignments`(`school_year_id`);
CREATE UNIQUE INDEX `module_assignments_module_id_learner_id_school_year_id_key` ON `module_assignments`(`module_id`, `learner_id`, `school_year_id`);

-- AlterTable: submissions
ALTER TABLE `submissions` ADD COLUMN `school_year_id` INTEGER NULL;

-- AlterTable: assessment_attempts
ALTER TABLE `assessment_attempts` ADD COLUMN `school_year_id` INTEGER NULL;

-- AlterTable: learner_progress
ALTER TABLE `learner_progress`
    ADD COLUMN `completed_school_year_id` INTEGER NULL,
    ADD COLUMN `school_year_id` INTEGER NULL;

-- AlterTable: attendance
ALTER TABLE `attendance` ADD COLUMN `school_year_id` INTEGER NULL;

-- AlterTable: schedules
ALTER TABLE `schedules` ADD COLUMN `school_year_id` INTEGER NULL;

-- AddForeignKey
ALTER TABLE `modules` ADD CONSTRAINT `modules_school_year_id_fkey` FOREIGN KEY (`school_year_id`) REFERENCES `school_years`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `module_assignments` ADD CONSTRAINT `module_assignments_school_year_id_fkey` FOREIGN KEY (`school_year_id`) REFERENCES `school_years`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `submissions` ADD CONSTRAINT `submissions_school_year_id_fkey` FOREIGN KEY (`school_year_id`) REFERENCES `school_years`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `assessment_attempts` ADD CONSTRAINT `assessment_attempts_school_year_id_fkey` FOREIGN KEY (`school_year_id`) REFERENCES `school_years`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `learner_progress` ADD CONSTRAINT `learner_progress_school_year_id_fkey` FOREIGN KEY (`school_year_id`) REFERENCES `school_years`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `learner_progress` ADD CONSTRAINT `learner_progress_completed_school_year_id_fkey` FOREIGN KEY (`completed_school_year_id`) REFERENCES `school_years`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `attendance` ADD CONSTRAINT `attendance_school_year_id_fkey` FOREIGN KEY (`school_year_id`) REFERENCES `school_years`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `schedules` ADD CONSTRAINT `schedules_school_year_id_fkey` FOREIGN KEY (`school_year_id`) REFERENCES `school_years`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `teacher_school_year_assignments` ADD CONSTRAINT `teacher_school_year_assignments_teacher_id_fkey` FOREIGN KEY (`teacher_id`) REFERENCES `teachers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `teacher_school_year_assignments` ADD CONSTRAINT `teacher_school_year_assignments_school_year_id_fkey` FOREIGN KEY (`school_year_id`) REFERENCES `school_years`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `teacher_school_year_assignments` ADD CONSTRAINT `teacher_school_year_assignments_learning_center_id_fkey` FOREIGN KEY (`learning_center_id`) REFERENCES `learning_centers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `learner_school_year_assignments` ADD CONSTRAINT `learner_school_year_assignments_learner_id_fkey` FOREIGN KEY (`learner_id`) REFERENCES `learners`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `learner_school_year_assignments` ADD CONSTRAINT `learner_school_year_assignments_school_year_id_fkey` FOREIGN KEY (`school_year_id`) REFERENCES `school_years`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `learner_school_year_assignments` ADD CONSTRAINT `learner_school_year_assignments_learning_center_id_fkey` FOREIGN KEY (`learning_center_id`) REFERENCES `learning_centers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `learner_school_year_assignments` ADD CONSTRAINT `learner_school_year_assignments_teacher_id_fkey` FOREIGN KEY (`teacher_id`) REFERENCES `teachers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `learner_school_year_assignments` ADD CONSTRAINT `learner_school_year_assignments_teacher_assignment_id_fkey` FOREIGN KEY (`teacher_assignment_id`) REFERENCES `teacher_school_year_assignments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
