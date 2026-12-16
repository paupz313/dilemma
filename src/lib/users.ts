import type { Choice } from './votes';

/** Characters as people count them, so an emoji counts once. Matches SQLite's length(). */
export function charCount(text: string): number {
  return [...text].length;
}

/** Trims, removes control characters except line breaks, and keeps at most one blank line in a row. */
export function cleanText(text: string, { multiline }: { multiline: boolean }): string {
  let clean = text.normalize('NFC').replace(/\r\n?/g, '\n');
  clean = clean.replace(multiline ? /[\u0000-\u0009\u000b-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g : /[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, '');
  if (multiline) clean = clean.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  else clean = clean.replace(/\s+/g, ' ');
  return clean.trim();
}

export const NAME_MAX = 30;

/**
 * Moves every vote from one voter ID to another: a guest's votes to the account
 * they sign in to. When both voted on the same dilemma, the account's vote stays.
 * Called only from the sign-in hook and from the step that retires the old guest cookie.
 */
export async function moveVotes(db: D1Database, fromId: string, toId: string): Promise<void> {
  if (!fromId || !toId || fromId === toId) return;
  await db.batch([
    db.prepare('UPDATE OR IGNORE votes SET voter_id = ? WHERE voter_id = ?').bind(toId, fromId),
    db.prepare('DELETE FROM votes WHERE voter_id = ?').bind(fromId),
  ]);
}

export interface VoteEntry {
  dilemmaId: number;
  day: string;
  question: string;
  optionA: string;
  optionB: string;
  choice: Choice;
}

/** The votes on someone's profile, newest dilemma first. */
export async function listVotes(db: D1Database, userId: string): Promise<VoteEntry[]> {
  const { results } = await db
    .prepare(
      `SELECT d.id AS dilemmaId, d.day, d.question, d.option_a AS optionA, d.option_b AS optionB, v.choice
       FROM votes v JOIN dilemmas d ON d.id = v.dilemma_id
       WHERE v.voter_id = ? ORDER BY d.day DESC LIMIT 500`,
    )
    .bind(userId)
    .all<VoteEntry>();
  return results;
}
