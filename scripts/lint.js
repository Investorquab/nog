// The checks a machine can do: every file parses, and nothing that shouldn't be here is here.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' }).split('\n').filter(Boolean);
let bad = 0;
const say = (f, what) => { bad++; console.error(`${f}: ${what}`); };
for (const f of files) {
  if (/\.(js|mjs)$/.test(f)) try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); } catch (e) { say(f, String(e.stderr).split('\n').slice(0, 5).join('\n')); }
  if (/^private\/|(^|\/)\.env$|\.db$|\.pem$/.test(f)) say(f, 'must not be in the repository');
  if (/\.(woff2|png|jpe?g|webp|mp4)$/.test(f)) continue;
  const text = readFileSync(f, 'utf8');
  if (/\b\d{8,10}:[A-Za-z0-9_-]{35}\b|fm2_[A-Za-z0-9+/=]{20,}|FlyV1 [f]m|sk-(or|ant)-[A-Za-z0-9-]{10,}|gh[pousr]_[A-Za-z0-9]{30,}|-----BEGIN [A-Z ]*PRIVATE [K]EY/.test(text)) say(f, 'looks like it holds a key');
  if (/^(web|phone|src|strange)\//.test(f) && /\u2014/.test(text)) say(f, 'has an em dash');
}
console.log(bad ? `${bad} problem(s)` : `${files.length} files, all fine`);
process.exit(bad ? 1 : 0);
