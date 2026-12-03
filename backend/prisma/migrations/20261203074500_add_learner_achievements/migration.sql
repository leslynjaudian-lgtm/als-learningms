-- CreateTable
CREATE TABLE IF NOT EXISTS `learner_achievements` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `learner_id` INTEGER NOT NULL,
    `achievement_code` VARCHAR(60) NOT NULL,
    `scope_key` VARCHAR(60) NOT NULL DEFAULT 'LIFETIME',
    `school_year_id` INTEGER NULL,
    `module_id` INTEGER NULL,
    `earned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `learner_achievements_learner_id_earned_at_idx`(`learner_id`, `earned_at`),
    INDEX `learner_achievements_school_year_id_idx`(`school_year_id`),
    UNIQUE INDEX `learner_achievements_learner_id_achievement_code_scope_key_key`(`learner_id`, `achievement_code`, `scope_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `learner_achievements` ADD CONSTRAINT `learner_achievements_learner_id_fkey` FOREIGN KEY (`learner_id`) REFERENCES `learners`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `learner_achievements` ADD CONSTRAINT `learner_achievements_school_year_id_fkey` FOREIGN KEY (`school_year_id`) REFERENCES `school_years`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
