-- One dilemma per day. `day` is a calendar date in Europe/Paris time.
CREATE TABLE dilemmas (
  id INTEGER PRIMARY KEY,
  day TEXT NOT NULL UNIQUE CHECK (day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  question TEXT NOT NULL UNIQUE,
  option_a TEXT NOT NULL,
  option_b TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- One vote per dilemma per person. `voter_id` is the guest cookie until accounts arrive.
CREATE TABLE votes (
  dilemma_id INTEGER NOT NULL REFERENCES dilemmas(id) ON DELETE CASCADE,
  voter_id TEXT NOT NULL,
  choice TEXT NOT NULL CHECK (choice IN ('a', 'b')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (dilemma_id, voter_id)
) WITHOUT ROWID;

CREATE INDEX votes_by_choice ON votes (dilemma_id, choice);
