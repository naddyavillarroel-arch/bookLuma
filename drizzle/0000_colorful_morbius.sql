CREATE TABLE `books` (
	`id` text PRIMARY KEY NOT NULL,
	`isbn13` text,
	`external_id` text,
	`title` text NOT NULL,
	`authors` text,
	`cover_url` text,
	`genre` text,
	`language` text,
	`page_count` integer,
	`created_by` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`server_updated_at` integer,
	`dirty` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE INDEX `books_isbn_idx` ON `books` (`isbn13`);--> statement-breakpoint
CREATE TABLE `local_photos` (
	`note_id` text PRIMARY KEY NOT NULL,
	`path` text NOT NULL,
	FOREIGN KEY (`note_id`) REFERENCES `notes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `note_tags` (
	`note_id` text NOT NULL,
	`tag_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`server_updated_at` integer,
	`dirty` integer DEFAULT true NOT NULL,
	PRIMARY KEY(`note_id`, `tag_id`),
	FOREIGN KEY (`note_id`) REFERENCES `notes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`tag_id`) REFERENCES `tags`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `notes` (
	`id` text PRIMARY KEY NOT NULL,
	`user_book_id` text,
	`type` text DEFAULT 'quote' NOT NULL,
	`content` text NOT NULL,
	`comment` text,
	`page` integer,
	`chapter` text,
	`is_favorite` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`server_updated_at` integer,
	`dirty` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`user_book_id`) REFERENCES `user_books`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `notes_book_idx` ON `notes` (`user_book_id`);--> statement-breakpoint
CREATE INDEX `notes_type_idx` ON `notes` (`type`);--> statement-breakpoint
CREATE INDEX `notes_updated_idx` ON `notes` (`updated_at`);--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text
);
--> statement-breakpoint
CREATE TABLE `sync_state` (
	`table` text PRIMARY KEY NOT NULL,
	`cursor` integer DEFAULT 0 NOT NULL,
	`last_sync_at` integer
);
--> statement-breakpoint
CREATE TABLE `tags` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`server_updated_at` integer,
	`dirty` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tags_name_uq` ON `tags` (`name`);--> statement-breakpoint
CREATE TABLE `user_books` (
	`id` text PRIMARY KEY NOT NULL,
	`book_id` text NOT NULL,
	`status` text DEFAULT 'want' NOT NULL,
	`rating` real,
	`started_at` integer,
	`finished_at` integer,
	`current_page` integer,
	`lent_to` text,
	`lent_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`server_updated_at` integer,
	`dirty` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`book_id`) REFERENCES `books`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_books_book_uq` ON `user_books` (`book_id`);--> statement-breakpoint
CREATE INDEX `user_books_status_idx` ON `user_books` (`status`);--> statement-breakpoint
CREATE TABLE `vocab_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`user_book_id` text,
	`term` text NOT NULL,
	`term_type` text DEFAULT 'word' NOT NULL,
	`lookup_status` text DEFAULT 'pending' NOT NULL,
	`meaning_es` text,
	`definition_en` text,
	`part_of_speech` text,
	`pronunciation` text,
	`context_sentence` text,
	`my_example` text,
	`page` integer,
	`status` text DEFAULT 'new' NOT NULL,
	`due_at` integer,
	`interval_days` real DEFAULT 0 NOT NULL,
	`ease` real DEFAULT 2.5 NOT NULL,
	`repetitions` integer DEFAULT 0 NOT NULL,
	`lapses` integer DEFAULT 0 NOT NULL,
	`last_reviewed_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`server_updated_at` integer,
	`dirty` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`user_book_id`) REFERENCES `user_books`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `vocab_due_idx` ON `vocab_entries` (`due_at`);--> statement-breakpoint
CREATE INDEX `vocab_status_idx` ON `vocab_entries` (`status`);--> statement-breakpoint
CREATE INDEX `vocab_lookup_idx` ON `vocab_entries` (`lookup_status`);--> statement-breakpoint
CREATE INDEX `vocab_term_idx` ON `vocab_entries` (`term`);--> statement-breakpoint
CREATE TABLE `vocab_tags` (
	`vocab_id` text NOT NULL,
	`tag_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`server_updated_at` integer,
	`dirty` integer DEFAULT true NOT NULL,
	PRIMARY KEY(`vocab_id`, `tag_id`),
	FOREIGN KEY (`vocab_id`) REFERENCES `vocab_entries`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`tag_id`) REFERENCES `tags`(`id`) ON UPDATE no action ON DELETE no action
);
