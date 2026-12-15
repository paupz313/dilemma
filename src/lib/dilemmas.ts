import { today } from './day';

export interface Dilemma {
  id: number;
  day: string;
  question: string;
  optionA: string;
  optionB: string;
}

interface Row {
  id: number;
  day: string;
  question: string;
  option_a: string;
  option_b: string;
}

const COLUMNS = 'id, day, question, option_a, option_b';

function toDilemma(row: Row | null): Dilemma | null {
  if (!row) return null;
  return { id: row.id, day: row.day, question: row.question, optionA: row.option_a, optionB: row.option_b };
}

/** The latest dilemma whose day has come, so the last one stays up when the schedule runs out. */
export async function getTodaysDilemma(db: D1Database): Promise<Dilemma | null> {
  const row = await db
    .prepare(`SELECT ${COLUMNS} FROM dilemmas WHERE day <= ? ORDER BY day DESC LIMIT 1`)
    .bind(today())
    .first<Row>();
  return toDilemma(row);
}

/** A dilemma that can be voted on: it exists and its day has come. */
export async function getOpenDilemma(db: D1Database, id: number): Promise<Dilemma | null> {
  const row = await db
    .prepare(`SELECT ${COLUMNS} FROM dilemmas WHERE id = ? AND day <= ?`)
    .bind(id, today())
    .first<Row>();
  return toDilemma(row);
}
