-- Add school-year-specific learner enrollment status to preserve each learner's
-- actual status within a given school year independently from subsequent transition decisions.
ALTER TABLE `learner_school_year_assignments`
  ADD COLUMN `enrollment_status` VARCHAR(50) NOT NULL DEFAULT 'Active';

-- Backfill historical archived school year rows based on their recorded historical status
UPDATE `learner_school_year_assignments` lsya
INNER JOIN `school_years` sy ON sy.`id` = lsya.`school_year_id`
SET lsya.`enrollment_status` = CASE
  WHEN lsya.`continuation_status` = 'PROGRAM_COMPLETER' THEN 'Completed'
  WHEN lsya.`continuation_status` IN ('INACTIVE_DROPPED', 'TRANSFERRED') THEN 'Inactive'
  ELSE 'Active'
END
WHERE sy.`status` = 'ARCHIVED';
