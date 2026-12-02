-- CreateTable: vocabulary_activities
CREATE TABLE `vocabulary_activities` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `module_id` INTEGER NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `activity_type` ENUM('FLASHCARDS', 'WORD_MATCHING', 'FILL_IN_THE_BLANKS') NOT NULL,
    `instructions` TEXT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 1,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `vocabulary_activities_module_id_idx`(`module_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable: vocabulary_items
CREATE TABLE `vocabulary_items` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `activity_id` INTEGER NOT NULL,
    `term` VARCHAR(255) NULL,
    `definition` TEXT NULL,
    `example_sentence` TEXT NULL,
    `image_url` VARCHAR(500) NULL,
    `sentence` TEXT NULL,
    `choices` JSON NULL,
    `correct_answer` VARCHAR(255) NULL,
    `correct_feedback` TEXT NULL,
    `incorrect_feedback` TEXT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 1,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `vocabulary_items_activity_id_idx`(`activity_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `vocabulary_activities`
    ADD CONSTRAINT `vocabulary_activities_module_id_fkey`
    FOREIGN KEY (`module_id`) REFERENCES `modules`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `vocabulary_items`
    ADD CONSTRAINT `vocabulary_items_activity_id_fkey`
    FOREIGN KEY (`activity_id`) REFERENCES `vocabulary_activities`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
