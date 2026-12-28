// Nog on this machine, with nothing connected: npm run rehearse
// Telegram, the models and the platform are the stand-ins from the tests. The pages and the phone are real.
import { world } from '../test/fakes.js';
const w = await world({}, { platform: process.argv.includes('--sprites') });
await w.movedIn(); await w.secrets(); await w.nog.ring('morning');
const at = await w.open(3);
console.log(`The public page   ${w.site}/\nKemi's phone link ${w.site}/p/${w.pass(3)}\nThe phone itself  ${at.url}#k=${at.pass}\n\nWhat the family has seen so far:\n`);
for (const m of w.tg.to(w.GROUP)) console.log(`  ${m.text.replaceAll('\n', '\n  ')}\n`);
console.log('Ctrl+C to stop.');
setInterval(() => {}, 1e6);
