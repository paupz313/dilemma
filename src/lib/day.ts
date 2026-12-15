/** The day changes at midnight in Paris. */
export const TIME_ZONE = 'Europe/Paris';

/** Today's date as YYYY-MM-DD in Paris time. */
export function today(now: Date = new Date()): string {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
