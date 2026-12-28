# Handover

For whoever picks this up next. Kept up to date with what is true, not what is planned.

**As of 28 December 2026**

## State

| | |
| --- | --- |
| The whole day: whisper, write, find, guess, reveal, throw away | Built. Passes against stand-ins |
| The public page with a made-up family | Built. Played through in Chrome at 320 to 1280 px, and by keyboard |
| A visitor whispers and gets a real phone | Built. Passes against stand-ins |
| `scripts/deploy.js` | Written. **Never run** |
| Telegram through a Fly.io connector | **Never tried** |
| Models through the OpenRouter connector: is it funny? | **Never tried** |
| Forking, filling and destroying a Sprite from inside another | **Never tried** |
| Played by real people | **No** |

## Next, in this order

1. Run the deploy. Its last step tries Telegram, the models, the pictures and a phone Sprite, and prints PASS or FAIL.
2. Read ten written phones out loud. If they aren't funny, change `src/words.js` before anything else.
3. A real family plays a real day.
4. Attack the live thing, and add it to `audit.md`.
5. Video, post, form. The deadline is 2 January, 07:59 UTC.

## Decisions worth knowing

- **One Nog, one family.** It keeps the data on the family's own Sprite, and the code small.
- **The page asks who told, too.** People who gave the secret away would otherwise know the answer at once and have nothing left to guess.
- **Strange phones replaced generic spares.** A spare phone pretending to be a real person's would have been a lie about them.
- **Home keeps the phone if there is no room for a Sprite.** A day without a phone is worse than a day without a fork.
- **No framework and no build step.** One optional dependency, `sharp`, which makes the pictures small.

## Where to be careful

- The path that `src/sprites.js` uses on `/.sprite/api.sock` comes from another project's working code, not from Fly.io's documentation. Check it first if forking fails.
- The empty phone has no internet and carries no connector labels. Keep it like that. A fork inherits its labels.
- Changing anything in `phone/` needs a new deploy, because phones are copied from a checkpoint.
