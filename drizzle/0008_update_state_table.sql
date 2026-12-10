CREATE TABLE IF NOT EXISTS `update_state` (
  `id` integer PRIMARY KEY NOT NULL,
  `installed_version` text DEFAULT '1.0' NOT NULL,
  `installed_commit` text DEFAULT '8ac2bff0' NOT NULL,
  `latest_commit` text DEFAULT '' NOT NULL,
  `latest_commit_message` text DEFAULT '' NOT NULL,
  `latest_commit_date` text DEFAULT '' NOT NULL,
  `latest_commit_url` text DEFAULT '' NOT NULL,
  `has_update` integer DEFAULT 0 NOT NULL,
  `last_checked_at` integer,
  `last_check_status` text DEFAULT 'nunca' NOT NULL,
  `last_check_error` text DEFAULT '' NOT NULL,
  `created_at` integer NOT NULL
);
--> statement-breakpoint
INSERT OR IGNORE INTO `update_state` (`id`, `installed_version`, `installed_commit`, `created_at`) VALUES (1, '1.0', '8ac2bff0', unixepoch('now') * 1000);
