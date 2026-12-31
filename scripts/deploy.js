// Puts Nog on Fly.io. Safe to run again: it updates what is there.
//
//   SPRITES_TOKEN=... NOG_ORG=my-org NOG_ZONE=Africa/Lagos npm run deploy
//
// The token is used from this machine only. It is never written down, and never sent into a Sprite.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from '../src/config.js';

const env = process.env, TOKEN = env.SPRITES_TOKEN, ORG = env.NOG_ORG, ZONE = env.NOG_ZONE || Intl.DateTimeFormat().resolvedOptions().timeZone;
const HOME = 'nog-home', PHONE = 'nog-phone', APP = '/home/sprite/nog', DATA = '/home/sprite/nog-data', ON = '/home/sprite/phone';
if (!TOKEN || !/^[a-z0-9-]+$/.test(ORG ?? '')) { console.error('This needs SPRITES_TOKEN and NOG_ORG. SETUP.md says where to find them.'); process.exit(2); }

const say = (l) => console.log(l);
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** One request. This script only ever touches Sprites called nog-something, and grants with the same start. */
async function api(method, at, body, { raw, fine = [] } = {}) {
  if (method !== 'GET' && !/nog-/.test(at) && !/^nog-/.test(body?.name ?? '') && !/^nog-/.test(body?.id ?? '')) throw new Error(`refusing to ${method} ${at}`);
  for (let i = 0; ; i++) {
    let r, text;
    try {
      r = await fetch(`https://api.sprites.dev/v1${at}`, { method, headers: { authorization: `Bearer ${TOKEN}`, 'sprites-api-version': '2026-12-01', 'content-type': raw ? 'application/octet-stream' : 'application/json' }, body: raw ?? (body && JSON.stringify(body)), signal: AbortSignal.timeout(300_000) });
      text = await r.text();
    } catch (e) { if (i < 4) { await wait(1500 * 2 ** i); continue; } throw e; }
    const failed = !r.ok || /^\s*\{"type"\s*:\s*"error"/m.test(text) || /"type"\s*:\s*"error"/.test(text.trim().split('\n').at(-1));
    if (!failed) return text;
    if (fine.some((f) => f.test(`${r.status} ${text}`))) return null;
    if (i < 4 && /^(409|429|5\d\d)$/.test(r.status) && !/already|exists/i.test(text)) { await wait(Math.max(1500 * 2 ** i, (Number(r.headers.get('retry-after')) || 0) * 1000)); continue; }
    throw new Error(`${method} ${at}: ${r.status} ${text.trim().slice(-500)}`);
  }
}
const at = (name, rest = '') => `/sprites/${name}${rest}`;
async function inside(name, command, { soft = false, timeout_ms = 300_000 } = {}) {
  const text = await api('POST', at(name, '/exec'), { command, timeout_ms, stream: false });
  const e = text.trim().split('\n').map((l) => { try { return JSON.parse(l); } catch { return {}; } }).findLast((l) => l.type === 'exec') ?? {};
  if (e.exit_status !== 0 && !soft) throw new Error(`on ${name}: ${command.slice(0, 120)}\n${e.stdout ?? ''}${e.stderr ?? ''}${e.type ? '' : text.slice(-400)}`);
  return `${e.stdout ?? ''}${soft ? e.stderr ?? '' : ''}`;
}
const put = (name, to, data) => api('PUT', at(name, `/fs/write?path=${encodeURIComponent(to)}`), null, { raw: data });
const missing = [/404/, /not[_ ]found/i], there = [/already|exists|taken/i];

async function make(name, labels, max_ram_gb) {
  if ((await api('GET', at(name), null, { fine: missing })) === null) await api('POST', '/sprites', { name, labels, config: { max_cpus: 2, max_ram_gb } });
  const now = JSON.parse(await api('GET', at(name))), have = now.labels ?? [];
  if (labels.some((l) => !have.includes(l))) await api('PUT', at(name), { labels: [...new Set([...have, ...labels])] });
}
/** Services don't get a login shell's PATH, so they need Node's whole address. */
async function node(name) {
  const look = async () => /^(\/\S+) v(\d+)\.(\d+)/m.exec(await inside(name, `for n in /usr/local/bin/node node; do bash -lc "$n -p 'process.execPath+String.fromCharCode(32)+process.version'" 2>/dev/null; done; true`));
  let m = await look();
  if (!m || Number(m[2]) < 22 || (m[2] === '22' && Number(m[3]) < 13)) {
    const d = 'https://nodejs.org/dist/latest-v24.x';
    await inside(name, `set -e; cd /tmp; l=$(curl -fsSL ${d}/SHASUMS256.txt | grep linux-x64.tar.gz); f=\${l##* }; curl -fsSLO ${d}/$f; echo "$l" | sha256sum -c -; sudo tar -xzf $f -C /usr/local --strip-components=1; rm $f`);
    m = await look();
  }
  if (!m) throw new Error(`no Node on ${name}`);
  return m[1];
}
const up = (name, url) => inside(name, `for i in $(seq 40); do curl -fsS -m 5 ${url} && exit 0; sleep 1; done; exit 1`);

say('1. The empty phone. Every phone Nog finds is a copy of this one');
await make(PHONE, [PHONE], 1);
const pn = await node(PHONE);
const files = [['server.js', 'phone/server.js'], ...readdirSync(path.join(ROOT, 'phone/public')).map((f) => [`public/${f}`, `phone/public/${f}`])];
await inside(PHONE, `rm -rf ${ON} && mkdir -p ${ON}/public`);
for (const [to, from] of files) await put(PHONE, `${ON}/${to}`, readFileSync(path.join(ROOT, from)));
await put(PHONE, `${ON}/package.json`, '{"type":"module"}\n');
const run = { argv: [pn, `${ON}/server.js`], cwd: ON };
await api('PUT', at(PHONE, '/services/look'), { endpoint: { port: 8081, protocol: 'http' }, process: run, restart: 'always', description: 'A phone somebody lost. Look, but only with your own link.' });
await api('PUT', at(PHONE, '/services/door'), { endpoint: { port: 8082, protocol: 'http' }, needs: ['look'], description: 'Where Nog fills a phone and reads the guesses. For nog-home only.' });
await api('POST', at(PHONE, '/policy/network'), { rules: [{ domain: '*', action: 'deny' }] });
await api('POST', at(PHONE, '/services/look/restart'));
if (!/"empty":true/.test(await up(PHONE, 'localhost:8082/health'))) throw new Error('The empty phone is not empty.');
const blank = `blank-${createHash('sha256').update(files.map(([, f]) => readFileSync(path.join(ROOT, f))).join('')).digest('hex').slice(0, 8)}-${Date.now().toString(36)}`;
await api('POST', at(PHONE, '/checkpoint'), { id: blank });

say('2. Nog\'s own Sprite');
await make(HOME, [HOME, ...(env.NOG_LABELS ?? '').split(/[\s,]+/).filter(Boolean)], 2);
const hn = await node(HOME);
await put(HOME, '/home/sprite/nog.tgz', execFileSync('tar', ['-czf', '-', 'package.json', 'package-lock.json', 'src', 'phone', 'web', 'strange'], { cwd: ROOT, maxBuffer: 1e8 }));
await inside(HOME, `set -e; mkdir -p ${APP} ${DATA}; chmod 700 ${DATA}; cd ${APP}; rm -rf src phone web strange; tar -xzf /home/sprite/nog.tgz; rm /home/sprite/nog.tgz; PATH="${path.posix.dirname(hn)}:$PATH" npm ci --omit=dev --no-audit --no-fund >/tmp/npm.log 2>&1 || tail -5 /tmp/npm.log`);

say('3. What Nog may do to a phone, and nothing else may');
for (const [id, service, from] of [['nog-fork', 'sprite.fork', HOME], ['nog-destroy', 'sprite.destroy', HOME], ['nog-door', 'door', HOME], ['nog-look', 'look', 'sprite_public_internet']]) {
  const g = { id, service_name: service, source: { labels_all: [from] }, target: { labels_all: [PHONE] } };
  if ((await api('POST', '/service-grants', g, { fine: there })) === null) await api('PUT', `/service-grants/${service}/${id}`, g);
}

say('4. His settings, his address and his alarm clock');
await api('PUT', at(HOME), { url_settings: { auth: 'public' } });
const base = (JSON.parse(await api('GET', at(HOME))).url ?? `https://http--${HOME}--default--${ORG}.sprites.app`).replace(/\/$/, '');
const settings = { NOG_BASE: base, NOG_DATA: DATA, NOG_ORG: ORG, NOG_SEED: PHONE, NOG_BLANK: blank, NOG_ZONE: ZONE, ...Object.fromEntries(['NOG_EVENING', 'NOG_BRAIN', 'NOG_WRITER', 'NOG_LISTENER', 'NOG_TALKER', 'NOG_HEARER', 'NOG_PAINTER', 'NOG_HOUSES', 'NOG_JUDGES', 'NOG_BUDGET', 'NOG_VOICE', 'NOG_ALBUM', 'NOG_CHAT_PICTURES', 'NOG_DEMO_WRITER', 'NOG_DEMO_PER_DAY', 'NOG_DEMO_PER_PERSON', 'NOG_DEMO_EVER', 'NOG_SOURCE'].filter((k) => env[k]).map((k) => [k, env[k]])) };
await put(HOME, `${APP}/nog.env`, `${Object.entries(settings).map(([k, v]) => `${k}='${String(v).replace(/[\n']/g, '')}'`).join('\n')}\n`);
const quiet = '--disable-warning=ExperimentalWarning';
await api('PUT', at(HOME, '/services/http'), { endpoint: { port: 8080, protocol: 'http' }, process: { argv: [hn, quiet, '--env-file=nog.env', 'src/main.js'], cwd: APP }, restart: 'always', description: 'Nog' });
await api('POST', at(HOME, '/services/http/restart'));
await up(HOME, 'localhost:8080/healthz');
const [eh, em] = (env.NOG_EVENING || '20:00').split(':').map(Number), many = Number(env.NOG_HOUSES) > 0;
// One family needs four alarms a day. Groups in other places have other mornings, so then he looks at every clock each half hour.
const alarms = many ? [['tick', '*/30 * * * *']] : [['night', '40 4 * * *'], ['morning', '30 7 * * *'], ['nudge', '10 13 * * *'], ['evening', `${em} ${eh} * * *`]];
for (const old of many ? ['night', 'morning', 'nudge', 'evening'] : ['tick']) await api('DELETE', at(HOME, `/automations/${old}`), null, { fine: missing });
for (const [name, expression] of alarms) {
  const alarm = { when: { type: 'cron', expression, timezone: ZONE }, enabled: true, action: { type: 'exec', argv: ['/bin/sh', '-c', `cd ${APP} && ${hn} ${quiet} --env-file=nog.env src/ring.js ${name}`], timeout: 900, after: 'sleep_if_woken' } };
  if ((await api('PUT', at(HOME, `/automations/${name}`), alarm, { fine: [/time ?zone/i] })) === null) { await api('DELETE', at(HOME, `/automations/${name}`)); await api('PUT', at(HOME, `/automations/${name}`), alarm); }
}

say('5. Trying every part of it\n');
const report = await inside(HOME, `cd ${APP} && ${hn} ${quiet} --env-file=nog.env src/doctor.js`, { soft: true, timeout_ms: 400_000 });
say(report.trim());
say(`\nHis page: ${base}`);
process.exit(/^FAIL/m.test(report) ? 1 : 0);
