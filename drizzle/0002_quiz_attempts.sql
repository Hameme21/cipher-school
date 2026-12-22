CREATE TABLE quiz_attempts (
  user_id TEXT NOT NULL REFERENCES users(id),
  attempt_id TEXT NOT NULL,
  step INTEGER NOT NULL CHECK (step BETWEEN 0 AND 11),
  score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 2),
  submitted_at TEXT NOT NULL,
  PRIMARY KEY (user_id, attempt_id)
);
--> statement-breakpoint
CREATE INDEX quiz_attempts_student_time ON quiz_attempts(user_id, submitted_at DESC);
--> statement-breakpoint
CREATE TRIGGER quiz_pass AFTER INSERT ON quiz_attempts WHEN NEW.score = 2
BEGIN
  INSERT OR IGNORE INTO progress(user_id, step) VALUES(NEW.user_id, NEW.step);
END;
