// The site version for a publish, which must be newer than the version the live site serves, so every
// publish raises it: the publish time as yyyymmddHHMM (local time, 24-hour), or the live version plus one
// minute when the publish time is not later than it (two publishes in the same minute, or a clock behind
// the live version). Prints that version.
// Usage: node tools/next-version.ts [live-version] [now]
//   live-version: the version the live site serves, yyyymmddHHMM; empty or absent when unknown.
//   now: the publish time as yyyymmddHHMM; the current local time when absent.
// Exits 1 without printing a version when an argument is not yyyymmddHHMM.

/** A version: a date and time as yyyymmddHHMM on a 24-hour clock, e.g. 202612211418. */
const VERSION_PATTERN = /^\d{12}$/;

/** `date` in the process's local time as yyyymmddHHMM (hour 00 to 23), the same text as `date +%Y%m%d%H%M`. */
export function versionOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}${pad(date.getHours())}${pad(date.getMinutes())}`;
}

// The version one minute after `version`, carrying into the hour, day, month and year (calendar arithmetic
// in UTC, so no daylight-saving change of the machine can skip or repeat a minute).
function nextMinute(version: string): string {
  const field = (start: number, end: number) => Number(version.slice(start, end));
  const next = new Date(Date.UTC(field(0, 4), field(4, 6) - 1, field(6, 8), field(8, 10), field(10, 12) + 1));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${next.getUTCFullYear()}${pad(next.getUTCMonth() + 1)}${pad(next.getUTCDate())}${pad(next.getUTCHours())}${pad(next.getUTCMinutes())}`;
}

// `now` when it is later than `live`, else one minute after `live`; `now` when `live` is unknown. Versions
// have a fixed width, so text order is time order.
const nextVersion = (now: string, live: string | null): string => (live === null || now > live ? now : nextMinute(live));

if (import.meta.main) {
  const [liveArgument = '', nowArgument] = process.argv.slice(2);
  const now = nowArgument ?? versionOf(new Date());
  const bad = [liveArgument, now].filter(value => value !== '' && !VERSION_PATTERN.test(value));
  if (bad.length || now === '') {
    console.error(`versions must be yyyymmddHHMM (24-hour), e.g. 202612211418; got ${JSON.stringify(process.argv.slice(2))}`);
    process.exit(1);
  }
  console.log(nextVersion(now, liveArgument === '' ? null : liveArgument));
}
