-- CreateTable
CREATE TABLE IF NOT EXISTS `word_definition_cache` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `word` VARCHAR(100) NOT NULL,
    `display_word` VARCHAR(100) NOT NULL,
    `language` VARCHAR(20) NOT NULL,
    `part_of_speech` VARCHAR(50) NULL,
    `definition` TEXT NOT NULL,
    `bisaya_meaning` TEXT NULL,
    `english_equivalent` VARCHAR(255) NULL,
    `example` TEXT NULL,
    `senses_json` LONGTEXT NULL,
    `source` VARCHAR(120) NOT NULL,
    `retrieved_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    INDEX `word_definition_cache_word_idx`(`word`),
    UNIQUE INDEX `word_definition_cache_word_language_key`(`word`, `language`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
