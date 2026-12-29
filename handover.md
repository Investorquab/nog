# Handover

For whoever picks this up next. Kept up to date with what is true, not what is planned.

**As of 28 December 2026**

## State

| | |
| --- | --- |
| The whole day: whisper, write, find, guess, reveal, throw away | Built. Passes against stand-ins |
| The public page with a made-up family | **Live on Fly.io.** Played through in Chrome at 320 to 1280 px, and by keyboard |
| A visitor whispers and gets a real phone | **Works on Fly.io.** Four timed on 28 December: 29 to 43 seconds, with pictures. One of them was in a phone-sized browser on a slowed connection |
| `scripts/deploy.js` | Works. About 25 seconds to update him |
| Telegram through a Fly.io connector | **Works on 28 December.** On 29 December one person played a whole first game with three accounts: moving in, whispers, phone, guesses, reveal |
| Talking to him in the group | The first try was bad: he mixed up who was speaking and thought the game was still on. He now gets the name, the state of the game, old stories and the last few lines. Tried against the real model, not yet by people |
| Models through a connector | Works, through a Custom API connector. OpenRouter's own has not been tried |
| Is it funny? | 12 of 12 phones that got an answer passed the checks on the first try. The owner reads them next |
| Forking, filling and destroying a Sprite from inside another | Works. 2.9 seconds to copy, fill and open one |
| Played by real people | **No** |

## Next, in this order

1. A real family plays a real day.
2. Attack the Telegram side for real, and add it to `audit.md`.
3. Video, post, form. The deadline is 2 January, 07:59 UTC.

## Decisions worth knowing

- **One Nog, one family.** It keeps the data on the family's own Sprite, and the code small.
- **The page asks who told, too.** People who gave the secret away would otherwise know the answer at once and have nothing left to guess.
- **Strange phones replaced generic spares.** A spare phone pretending to be a real person's would have been a lie about them.
- **Home keeps the phone if there is no room for a Sprite.** A day without a phone is worse than a day without a fork.
- **No framework and no build step.** One optional dependency, `sharp`, which makes the pictures small.

## Where to be careful

- The path that `src/sprites.js` uses on `/.sprite/api.sock` isn't in Fly.io's documentation. It works as of 28 December. Check it first if forking fails.
- The empty phone has no internet and carries no connector labels. Keep it like that. A fork inherits its labels.
- Changing anything in `phone/` needs a new deploy, because phones are copied from a checkpoint.
