CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, salt TEXT NOT NULL, website TEXT NOT NULL DEFAULT '');
--> statement-breakpoint
CREATE TABLE sessions (token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE progress (user_id TEXT NOT NULL REFERENCES users(id), step INTEGER NOT NULL, PRIMARY KEY(user_id, step));
--> statement-breakpoint
CREATE TABLE requests (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), website TEXT NOT NULL, created TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE attempts (key TEXT PRIMARY KEY, count INTEGER NOT NULL, until_time INTEGER NOT NULL);
