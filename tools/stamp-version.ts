// Writes assets/version.js, which sets window.BCB_VERSION to the site version: the local time as
// yyyymmddHHMM on a 24-hour clock (the same text as `date +%Y%m%d%H%M`), e.g. 202612211418.
// An optional argument sets that version instead of the current time; it must have the same form.
// Prints the version written; exits 1 without writing when the argument is malformed.
// Usage: node tools/stamp-version.ts [version]
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VERSION_PATTERN = /^\d{12}$/;
const BANNER = '// Site version: local time of the last publish, yyyymmddHHMM (24-hour). Written by tools/stamp-version.ts.\n';

// Local time of date as yyyymmddHHMM (hour 00 to 23).
function versionOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}${pad(date.getHours())}${pad(date.getMinutes())}`;
}

const version = process.argv[2] ?? versionOf(new Date());
if (!VERSION_PATTERN.test(version)) {
  console.error(`version "${version}" must be yyyymmddHHMM (24-hour), e.g. 202612211418`);
  process.exit(1);
}
writeFileSync(join(root, 'assets/version.js'), `${BANNER}window.BCB_VERSION = '${version}';\n`);
console.log(version);
