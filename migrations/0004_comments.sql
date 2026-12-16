-- Arguments: one comment argues for one side of a dilemma.
CREATE TABLE comments (
  id INTEGER PRIMARY KEY,
  dilemma_id INTEGER NOT NULL REFERENCES dilemmas(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  side TEXT NOT NULL CHECK (side IN ('a', 'b')),
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 280),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  -- Set when the comment reaches three reports. Only its author still sees it.
  hidden_at TEXT
);

CREATE INDEX comments_by_side ON comments (dilemma_id, side, id);
CREATE INDEX comments_by_user ON comments (user_id, id);

-- One report per person per comment.
CREATE TABLE reports (
  comment_id INTEGER NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  reporter_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  PRIMARY KEY (comment_id, reporter_id)
) WITHOUT ROWID;

CREATE INDEX reports_by_reporter ON reports (reporter_id, created_at);
