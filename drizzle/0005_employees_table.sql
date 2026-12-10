CREATE TABLE `employees` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `name` text NOT NULL,
  `role` text DEFAULT '' NOT NULL,
  `contact` text DEFAULT '' NOT NULL,
  `notes` text DEFAULT '' NOT NULL,
  `active` integer DEFAULT 1 NOT NULL,
  `created_at` integer NOT NULL
);
