-- Forward rollback migration: Remove Vocabulary Interactions tables only
-- Preserves all existing modules, assessments, learners, teachers, submissions, attendance, and school years.

DROP TABLE IF EXISTS `vocabulary_items`;
DROP TABLE IF EXISTS `vocabulary_activities`;
