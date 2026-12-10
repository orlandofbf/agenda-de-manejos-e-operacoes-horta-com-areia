CREATE TABLE `production_places` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `name` text NOT NULL,
  `kind` text DEFAULT 'Canteiro' NOT NULL,
  `place` text DEFAULT '' NOT NULL,
  `notes` text DEFAULT '' NOT NULL,
  `active` integer DEFAULT 1 NOT NULL,
  `created_at` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `production_places` (`id`, `name`, `kind`, `place`, `notes`, `active`, `created_at`)
SELECT l.`id`, l.`name`, l.`kind`, COALESCE(p.`place`, ''), l.`notes`, l.`active`, l.`created_at`
FROM `locations` l LEFT JOIN `properties` p ON p.`id` = l.`property_id`;
--> statement-breakpoint
INSERT INTO `production_places` (`name`, `kind`, `place`, `notes`, `active`, `created_at`)
SELECT p.`name`, 'Área de cultivo', p.`place`, p.`notes`, p.`active`, p.`created_at`
FROM `properties` p WHERE NOT EXISTS (SELECT 1 FROM `locations` l WHERE l.`property_id` = p.`id`);
--> statement-breakpoint
ALTER TABLE `cycles` ADD COLUMN `production_place_id` integer;
--> statement-breakpoint
ALTER TABLE `schedules` ADD COLUMN `production_place_id` integer;
--> statement-breakpoint
ALTER TABLE `tasks` ADD COLUMN `production_place_id` integer;
--> statement-breakpoint
UPDATE `cycles` SET `production_place_id` = `location_id` WHERE `location_id` IS NOT NULL;
--> statement-breakpoint
UPDATE `schedules` SET `production_place_id` = `location_id` WHERE `location_id` IS NOT NULL;
--> statement-breakpoint
UPDATE `tasks` SET `production_place_id` = `location_id` WHERE `location_id` IS NOT NULL;
--> statement-breakpoint
UPDATE `cycles` SET `production_place_id` = (SELECT pp.`id` FROM `production_places` pp WHERE pp.`name` = (SELECT pr.`name` FROM `properties` pr WHERE pr.`id` = `cycles`.`property_id`) LIMIT 1) WHERE `production_place_id` IS NULL AND `property_id` IS NOT NULL;
--> statement-breakpoint
UPDATE `schedules` SET `production_place_id` = (SELECT pp.`id` FROM `production_places` pp WHERE pp.`name` = (SELECT pr.`name` FROM `properties` pr WHERE pr.`id` = `schedules`.`property_id`) LIMIT 1) WHERE `production_place_id` IS NULL AND `property_id` IS NOT NULL;
--> statement-breakpoint
UPDATE `tasks` SET `production_place_id` = (SELECT pp.`id` FROM `production_places` pp WHERE pp.`name` = (SELECT pr.`name` FROM `properties` pr WHERE pr.`id` = `tasks`.`property_id`) LIMIT 1) WHERE `production_place_id` IS NULL AND `property_id` IS NOT NULL;
--> statement-breakpoint
UPDATE `cycles` SET `production_place_id` = (SELECT pp.`id` FROM `locations` l JOIN `production_places` pp ON pp.`id` = l.`id` WHERE l.`property_id` = `cycles`.`property_id` LIMIT 1) WHERE `production_place_id` IS NULL AND `property_id` IS NOT NULL;
--> statement-breakpoint
UPDATE `schedules` SET `production_place_id` = (SELECT pp.`id` FROM `locations` l JOIN `production_places` pp ON pp.`id` = l.`id` WHERE l.`property_id` = `schedules`.`property_id` LIMIT 1) WHERE `production_place_id` IS NULL AND `property_id` IS NOT NULL;
--> statement-breakpoint
UPDATE `tasks` SET `production_place_id` = (SELECT pp.`id` FROM `locations` l JOIN `production_places` pp ON pp.`id` = l.`id` WHERE l.`property_id` = `tasks`.`property_id` LIMIT 1) WHERE `production_place_id` IS NULL AND `property_id` IS NOT NULL;
