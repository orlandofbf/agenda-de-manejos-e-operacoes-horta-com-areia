CREATE TABLE `operation_type_seed_state` (
	`id` integer PRIMARY KEY NOT NULL,
	`seeded` integer DEFAULT 0 NOT NULL,
	`seeded_at` integer,
	`created_at` integer NOT NULL
);
