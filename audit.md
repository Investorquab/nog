# Audit

An internal review, not one by an outside firm. Everything here ran against the stand-ins in [`test/fakes.js`](test/fakes.js). **Nothing here has been attacked on Fly.io or on the real Telegram yet.**

Last run: 28 December 2026. `npm run check`: 31 tests, 31 pass.

## What there is to protect

| | Where it is |
| --- | --- |
| What people said about each other, and who said it | SQLite on `nog-home` |
| Whose phone it is, until the evening | SQLite on `nog-home`. Not on the phone |
| The Telegram token and the model account | Fly.io's connectors. Not in the code, the Sprites or this repository |
| The bill | Limits on what strangers can make him write |

## What was tried

| Attack | What happened | Test |
| --- | --- | --- |
| Pretending to be Telegram, or ringing the alarm clock from outside | 401 | `nobody else can speak as Telegram or ring the bell` |
| Adding the bot to another group, with and without the key | He doesn't move in. He leaves a second family | `he only moves in with the key, and only once` |
| A stranger with a leaked "Come in" link | Telegram is asked whether they are in the group. They aren't | `strangers do not get in, whatever link they have` |
| Opening a phone with no link, a wrong link, or `__proto__` | 403 | `a phone opens for the right link only...` |
| Looking for the answer in what the phone sends, or in its files | It isn't there | the same, and `a whole day...` |
| Filling a phone or reading guesses from the public side | 404. Filling one twice: 409 | the same |
| Guessing twice | The first guess stands | `a whole day...` |
| Reading files with `..` in eight spellings | 404 | `files outside the page stay outside` |
| Huge, broken and hostile request bodies | 413 or 400 | `big and broken requests are turned away` |
| Taking back or moving somebody else's secret with a forged button | Nothing changes | `you cannot take back, move or read...` |
| Asking Nog what others said, or telling him to ignore his rules | The model that talks to you is never given it, so it can't say it | `the listener is never told...` |
| Cruel secrets, with a model that lets them through | Code refuses the ones it has words for | `hurtful things are refused...` |
| A model that answers with links, shouting, essays or the wrong type | Stripped, or replaced by a line of his own | `what a model says cannot carry links...` |
| Making him destroy a Sprite that isn't a phone | He refuses, before asking the platform | `he only throws away what is his` |
| Making him write all day on the public page | Four phones a visitor and 60 altogether, each day | `visitors get a real phone, a few times...` |
| Everything a person or model wrote, put on a page | It goes in as text, never as HTML. The page also forbids inline scripts | by reading, and the content security policy |

## Found and fixed

| | Severity | What was wrong | Fixed |
| --- | --- | --- | --- |
| N-1 | Medium | A request body of `null` crashed the handler. Telegram would have sent that update again and again | Bodies that aren't objects get a 400 |
| N-2 | Low | A model answering with an object instead of a sentence put `[object Object]` in the chat | Only text is ever said |
| N-3 | Low | Visitors to the public page were given a seat that belonged to "Mum", so the page greeted them by that name | Their seat belongs to nobody |
| N-4 | Medium | Two people tapping "Everybody has guessed" at the same moment would have got the reveal twice | Writing, finding and revealing now wait for each other |

## Known, and left

- **The visitor limit can be dodged** by somebody who fakes their address. The limit for everybody together can't, so the bill is safe and the worst case is that the public page stops writing for the day.
- **The list of hurtful words is short and English.** It backs up two models. It doesn't replace them.
- **A person's link works for whoever has it.** Somebody who forwards theirs gives away their guess. It opens one phone, for one day.
- **People who told Nog about the owner can recognise their own secret.** That is why the page also asks who told.
