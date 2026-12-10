CREATE TABLE IF NOT EXISTS `setup_state` (
  `id` integer PRIMARY KEY NOT NULL,
  `dismissed` integer DEFAULT 0 NOT NULL,
  `dismissed_at` integer,
  `created_at` integer NOT NULL
);
--> statement-breakpoint
INSERT OR IGNORE INTO `setup_state` (`id`, `dismissed`, `created_at`) VALUES (1, 0, unixepoch('now') * 1000);
