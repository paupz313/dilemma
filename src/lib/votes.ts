export type Choice = 'a' | 'b';

export interface Results {
  /** What this person voted. */
  choice: Choice;
  a: number;
  b: number;
}

export function isChoice(value: unknown): value is Choice {
  return value === 'a' || value === 'b';
}

function countsQuery(db: D1Database, dilemmaId: number) {
  return db
    .prepare('SELECT choice, COUNT(*) AS n FROM votes WHERE dilemma_id = ? GROUP BY choice')
    .bind(dilemmaId);
}

function ownVoteQuery(db: D1Database, dilemmaId: number, voterId: string) {
  return db
    .prepare('SELECT choice FROM votes WHERE dilemma_id = ? AND voter_id = ?')
    .bind(dilemmaId, voterId);
}

function toResults(own: { choice: Choice }[], counts: { choice: Choice; n: number }[]): Results | null {
  if (!own[0]) return null;
  const results: Results = { choice: own[0].choice, a: 0, b: 0 };
  for (const row of counts) results[row.choice] = row.n;
  return results;
}

/**
 * The split for a dilemma, or null when this person has not voted on it.
 * Results stay hidden until the person votes.
 */
export async function getResults(db: D1Database, dilemmaId: number, voterId: string | null): Promise<Results | null> {
  if (!voterId) return null;
  const [own, counts] = await db.batch<any>([ownVoteQuery(db, dilemmaId, voterId), countsQuery(db, dilemmaId)]);
  return toResults(own.results, counts.results);
}

/**
 * Records a vote. The only write path for votes: the caller must have checked
 * Turnstile, that the dilemma is open, and taken voterId from the guest cookie.
 * A second vote from the same person changes nothing and returns the first one.
 */
export async function castVote(
  db: D1Database,
  vote: { dilemmaId: number; voterId: string; choice: Choice },
): Promise<Results> {
  const [, own, counts] = await db.batch<any>([
    db
      .prepare('INSERT INTO votes (dilemma_id, voter_id, choice) VALUES (?, ?, ?) ON CONFLICT DO NOTHING')
      .bind(vote.dilemmaId, vote.voterId, vote.choice),
    ownVoteQuery(db, vote.dilemmaId, vote.voterId),
    countsQuery(db, vote.dilemmaId),
  ]);
  const results = toResults(own.results, counts.results);
  if (!results) throw new Error('Vote was not recorded');
  return results;
}
