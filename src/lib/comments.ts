import { env } from 'cloudflare:workers';
import type { SessionUser } from './auth';
import { getOpenDilemma } from './dilemmas';
import { charCount, cleanText } from './users';
import type { Choice } from './votes';

export const BODY_MAX = 280;
export const PAGE_SIZE = 20;
/** A comment hides once this many different people report it. */
export const REPORTS_TO_HIDE = 3;
const COMMENTS_PER_HOUR = 10;
const REPORTS_PER_DAY = 20;

export interface Comment {
  id: number;
  side: Choice;
  body: string;
  author: string;
  createdAt: string;
  mine: boolean;
  reported: boolean;
  hidden: boolean;
}

export interface CommentPage {
  comments: Comment[];
  /** Pass as `before` to get the next page, or null at the end. */
  next: number | null;
  counts: Record<Choice, number>;
}

export type Outcome<T> = { ok: true; value: T } | { ok: false; status: number; error: string };

const fail = (status: number, error: string) => ({ ok: false as const, status, error });

interface Row {
  id: number;
  side: Choice;
  body: string;
  author: string;
  created_at: string;
  hidden_at: string | null;
  mine: number;
  reported: number;
}

function toComment(row: Row): Comment {
  return {
    id: row.id,
    side: row.side,
    body: row.body,
    author: row.author || 'Someone',
    createdAt: row.created_at,
    mine: row.mine === 1,
    reported: row.reported === 1,
    hidden: row.hidden_at !== null,
  };
}

function hasVotedQuery(db: D1Database, dilemmaId: number, userId: string) {
  return db.prepare('SELECT 1 AS yes FROM votes WHERE dilemma_id = ? AND voter_id = ?').bind(dilemmaId, userId);
}

/**
 * One page of arguments for one side, newest first. Like the results, arguments
 * stay hidden until the person has voted. A hidden comment shows only to its author.
 */
export async function listComments(
  db: D1Database,
  viewer: SessionUser | null,
  query: { dilemmaId: number; side: Choice; before: number | null },
): Promise<Outcome<CommentPage>> {
  if (!viewer) return fail(403, 'Vote first');
  const [voted, rows, counts] = await db.batch<any>([
    hasVotedQuery(db, query.dilemmaId, viewer.id),
    db
      .prepare(
        `SELECT c.id, c.side, c.body, u.name AS author, c.created_at, c.hidden_at,
                c.user_id = ?1 AS mine,
                EXISTS (SELECT 1 FROM reports r WHERE r.comment_id = c.id AND r.reporter_id = ?1) AS reported
         FROM comments c JOIN "user" u ON u.id = c.user_id
         WHERE c.dilemma_id = ?2 AND c.side = ?3
           AND (c.hidden_at IS NULL OR c.user_id = ?1)
           AND (?4 IS NULL OR c.id < ?4)
         ORDER BY c.id DESC LIMIT ?5`,
      )
      .bind(viewer.id, query.dilemmaId, query.side, query.before, PAGE_SIZE + 1),
    db
      .prepare('SELECT side, COUNT(*) AS n FROM comments WHERE dilemma_id = ? AND hidden_at IS NULL GROUP BY side')
      .bind(query.dilemmaId),
  ]);
  if (!voted.results[0]) return fail(403, 'Vote first');

  const page = (rows.results as Row[]).map(toComment);
  const more = page.length > PAGE_SIZE;
  if (more) page.pop();
  const tally: Record<Choice, number> = { a: 0, b: 0 };
  for (const row of counts.results as { side: Choice; n: number }[]) tally[row.side] = row.n;
  return { ok: true, value: { comments: page, next: more ? page[page.length - 1].id : null, counts: tally } };
}

/** Spreads bursts out per account. The hourly and daily caps below are the firm limits. */
async function underBurstLimit(userId: string): Promise<boolean> {
  const { success } = await env.WRITE_LIMIT.limit({ key: userId });
  return success;
}

/**
 * Posts an argument. Only an account can post, only on a dilemma whose day has
 * come and that this account voted on, and at most 10 an hour.
 */
export async function postComment(
  db: D1Database,
  user: SessionUser | null,
  input: { dilemmaId: number; side: Choice; body: string },
): Promise<Outcome<Comment>> {
  if (!user || user.isAnonymous) return fail(401, 'Sign in to write an argument');
  if (!user.name) return fail(400, 'Choose a name first');

  const body = cleanText(input.body, { multiline: true });
  if (!body) return fail(400, 'Write something first');
  if (charCount(body) > BODY_MAX) return fail(400, `Keep it under ${BODY_MAX} characters`);

  const dilemma = await getOpenDilemma(db, input.dilemmaId);
  if (!dilemma) return fail(404, 'No such dilemma');
  if (!(await underBurstLimit(user.id))) return fail(429, 'Slow down a little');

  const [voted, recent] = await db.batch<any>([
    hasVotedQuery(db, dilemma.id, user.id),
    db
      .prepare(`SELECT COUNT(*) AS n FROM comments WHERE user_id = ? AND created_at > strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-1 hour')`)
      .bind(user.id),
  ]);
  if (!voted.results[0]) return fail(403, 'Vote first');
  if (recent.results[0].n >= COMMENTS_PER_HOUR) return fail(429, 'That is a lot of arguments for one hour. Try again later.');

  const row = await db
    .prepare('INSERT INTO comments (dilemma_id, user_id, side, body) VALUES (?, ?, ?, ?) RETURNING id, side, body, created_at')
    .bind(dilemma.id, user.id, input.side, body)
    .first<{ id: number; side: Choice; body: string; created_at: string }>();
  if (!row) return fail(500, 'Your argument was not saved');
  return {
    ok: true,
    value: { ...row, createdAt: row.created_at, author: user.name, mine: true, reported: false, hidden: false },
  };
}

/** Deletes a comment, only if it belongs to this account. Its reports go with it. */
export async function deleteComment(db: D1Database, user: SessionUser | null, commentId: number): Promise<Outcome<null>> {
  if (!user || user.isAnonymous) return fail(401, 'Sign in first');
  const result = await db.prepare('DELETE FROM comments WHERE id = ? AND user_id = ?').bind(commentId, user.id).run();
  if (!result.meta.changes) return fail(404, 'No such comment');
  return { ok: true, value: null };
}

/**
 * Reports someone else's comment, once per account. The account must be able to
 * see the comment, so it must have voted on that dilemma. At three reports from
 * different accounts the comment hides for everyone but its author.
 */
export async function reportComment(db: D1Database, user: SessionUser | null, commentId: number): Promise<Outcome<{ hidden: boolean }>> {
  if (!user || user.isAnonymous) return fail(401, 'Sign in to report');

  const comment = await db
    .prepare(
      `SELECT c.user_id, c.hidden_at,
              EXISTS (SELECT 1 FROM votes v WHERE v.dilemma_id = c.dilemma_id AND v.voter_id = ?) AS voted
       FROM comments c WHERE c.id = ?`,
    )
    .bind(user.id, commentId)
    .first<{ user_id: string; hidden_at: string | null; voted: number }>();
  if (!comment || !comment.voted || (comment.hidden_at && comment.user_id !== user.id)) return fail(404, 'No such comment');
  if (comment.user_id === user.id) return fail(400, 'You can delete your own argument instead');
  if (!(await underBurstLimit(user.id))) return fail(429, 'Slow down a little');

  const recent = await db
    .prepare(`SELECT COUNT(*) AS n FROM reports WHERE reporter_id = ? AND created_at > strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-1 day')`)
    .bind(user.id)
    .first<{ n: number }>();
  if ((recent?.n ?? 0) >= REPORTS_PER_DAY) return fail(429, 'You have reported a lot today. Try again tomorrow.');

  const [, hide] = await db.batch([
    db.prepare('INSERT OR IGNORE INTO reports (comment_id, reporter_id) VALUES (?, ?)').bind(commentId, user.id),
    db
      .prepare(
        `UPDATE comments SET hidden_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
         WHERE id = ? AND hidden_at IS NULL AND (SELECT COUNT(*) FROM reports WHERE comment_id = ?) >= ?`,
      )
      .bind(commentId, commentId, REPORTS_TO_HIDE),
  ]);
  return { ok: true, value: { hidden: hide.meta.changes > 0 } };
}

export interface OwnComment {
  id: number;
  dilemmaId: number;
  question: string;
  option: string;
  body: string;
  createdAt: string;
  hidden: boolean;
}

/** Someone's own comments for their profile, newest first. */
export async function listOwnComments(db: D1Database, userId: string): Promise<OwnComment[]> {
  const { results } = await db
    .prepare(
      `SELECT c.id, c.dilemma_id AS dilemmaId, d.question,
              CASE c.side WHEN 'a' THEN d.option_a ELSE d.option_b END AS option,
              c.body, c.created_at AS createdAt, c.hidden_at IS NOT NULL AS hidden
       FROM comments c JOIN dilemmas d ON d.id = c.dilemma_id
       WHERE c.user_id = ? ORDER BY c.id DESC LIMIT 500`,
    )
    .bind(userId)
    .all<Omit<OwnComment, 'hidden'> & { hidden: number }>();
  return results.map((row) => ({ ...row, hidden: row.hidden === 1 }));
}
