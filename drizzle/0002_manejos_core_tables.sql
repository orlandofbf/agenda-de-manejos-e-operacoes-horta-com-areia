DROP TABLE IF EXISTS entries;
--> statement-breakpoint
DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
CREATE TABLE students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  contact TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE properties (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER,
  name TEXT NOT NULL,
  place TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE locations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'Canteiro',
  notes TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE crops (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  variety TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE cycles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT NOT NULL,
  property_id INTEGER,
  location_id INTEGER,
  crop_id INTEGER,
  planted_on TEXT NOT NULL DEFAULT '',
  expected_harvest_on TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'ativo',
  notes TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE operation_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'manejo',
  description TEXT NOT NULL DEFAULT '',
  default_carencia_dias INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE inputs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'outro',
  unit TEXT NOT NULL DEFAULT 'un',
  stock REAL NOT NULL DEFAULT 0,
  carencia_dias INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE schedules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  operation_type_id INTEGER,
  student_id INTEGER,
  property_id INTEGER,
  location_id INTEGER,
  cycle_id INTEGER,
  input_id INTEGER,
  responsible TEXT NOT NULL DEFAULT '',
  start_date TEXT NOT NULL,
  time_start TEXT NOT NULL DEFAULT '',
  time_end TEXT NOT NULL DEFAULT '',
  recurrence TEXT NOT NULL DEFAULT 'unica',
  interval_count INTEGER NOT NULL DEFAULT 1,
  weekdays TEXT NOT NULL DEFAULT '',
  until_date TEXT NOT NULL DEFAULT '',
  dose TEXT NOT NULL DEFAULT '',
  volume TEXT NOT NULL DEFAULT '',
  quantity REAL,
  carencia_dias INTEGER,
  notes TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  schedule_id INTEGER,
  title TEXT NOT NULL,
  operation_type_id INTEGER,
  student_id INTEGER,
  property_id INTEGER,
  location_id INTEGER,
  cycle_id INTEGER,
  input_id INTEGER,
  responsible TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL,
  time_start TEXT NOT NULL DEFAULT '',
  time_end TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pendente',
  dose TEXT NOT NULL DEFAULT '',
  volume TEXT NOT NULL DEFAULT '',
  quantity REAL,
  carencia_dias INTEGER,
  stock_applied INTEGER NOT NULL DEFAULT 0,
  execution_notes TEXT NOT NULL DEFAULT '',
  ack_at INTEGER,
  executed_at INTEGER,
  reviewed_at INTEGER,
  notes TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
