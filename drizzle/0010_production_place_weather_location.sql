ALTER TABLE `production_places` ADD COLUMN `city` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `production_places` ADD COLUMN `state` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `production_places` ADD COLUMN `latitude` real;
--> statement-breakpoint
ALTER TABLE `production_places` ADD COLUMN `longitude` real;
--> statement-breakpoint
ALTER TABLE `production_places` ADD COLUMN `resolved_location` text DEFAULT '' NOT NULL;
