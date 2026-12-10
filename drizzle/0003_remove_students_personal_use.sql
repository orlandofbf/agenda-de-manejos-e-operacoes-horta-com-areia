ALTER TABLE `properties` DROP COLUMN `student_id`;
--> statement-breakpoint
ALTER TABLE `schedules` DROP COLUMN `student_id`;
--> statement-breakpoint
ALTER TABLE `tasks` DROP COLUMN `student_id`;
--> statement-breakpoint
DROP TABLE IF EXISTS `students`;
