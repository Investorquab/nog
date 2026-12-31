# Handover

For whoever picks this up next. Kept up to date with what is true, not what is planned.

**As of 31 December 2026**

## State

| | |
| --- | --- |
| The whole day: whisper, write, find, guess, reveal, throw away | Built. Passes against stand-ins |
| The film | Two minutes and three seconds. Nog explains himself, in a Deepgram voice, and every spoken word is on the screen too. The family scenes are drawn. The "Try it" and "Try to break him" parts were recorded on the live page on 31 December, with a phone that was written while the camera ran. The waiting (31 seconds) is cut out and the film says so. The back of the phone is Nog's own page, drawn larger, with what that phone's computer answered through the Sprites API. The reveal of Zee is drawn too, because the click missed the button. The tune is Jingle Bells (1857), made with a few lines of code. The README plays a smaller copy without sound, `docs/nog.webp` |
| Voicemail, through Deepgram | **Works on Fly.io on 31 December.** A visitor's phone was written, drawn, recorded and on its own Sprite in 34 seconds. The same words are read out in the group in the morning. Passes against stand-ins, and has **not** been seen on the real Telegram yet |
| The album, through Box | Making the folder, adding, changing and reading a file work on the real Box. A whole evening passes against stand-ins. **No real page has been made yet**: that needs a day with a phone about somebody in the family |
| The public page | **Live on Fly.io.** Rebuilt twice on 29 December. Every part is a strip with words on the left and a phone on the right: a moving chat, six phones that are written already, your own people, and a Nog to trick. Played in Chrome at 375 and 1366 px |
| A visitor whispers and gets a real phone | **Works on Fly.io.** Four timed on 28 December: 29 to 43 seconds, with pictures. With the visitor's own people, on 29 December: 30 seconds |
| `scripts/deploy.js` | Works. About 25 seconds to update him |
| Telegram through a Fly.io connector | **Works on 28 December.** On 29 December one person played a whole first game with three accounts: moving in, whispers, phone, guesses, reveal |
| Talking to him in the group | The first try was bad: he mixed up who was speaking and thought the game was still on. He now gets the name, the state of the game, old stories and the last few lines. Tried against the real model, not yet by people |
| Models through a connector | Works, through a Custom API connector. OpenRouter's own has not been tried |
| Is it funny? | 12 of 12 phones that got an answer passed the checks on the first try. The owner reads them next |
| Forking, filling and destroying a Sprite from inside another | Works. 2.9 seconds to copy, fill and open one |
| Several groups with one bot | Built. Passes against stand-ins. No second group has been added on the real Telegram |
| Listening, notes, joining in | Built. Ten ways of saying yes, no and other things were all understood by the real model. He stayed silent in a chat about a father in hospital. On 29 December a real group switched listening on in plain words. Nobody has watched him for a whole day yet |
| Voice notes and pictures | Built. The real models understood a recorded voice note and a picture. Voice notes go through Deepgram now, if it is connected. The second Telegram connector is in place since 31 December. Nobody has sent him a real voice note yet |
| The purse | Works on Fly.io. He writes down what each answer cost |
| Played by real people | **One**, with three accounts |

## Next, in this order

1. The bot's key was changed on 31 December, and Telegram says PASS. Next: a real voice note, a real voicemail in the group, and a real page in the album.
2. Make the repository public, set `NOG_SOURCE` to its address and deploy again, so the page links to the guide and to `audit.md`.
3. Post with the film, then send the form. The deadline is 2 January, 07:59 UTC.

After that: a second group on the real Telegram, a family that plays for a week, and voice notes.

## Decisions worth knowing

- **The judges' link** is the page with `#judge=` and a code. The deploy report prints it. It goes in the form and nowhere else. Two groups and a fifth of the money are kept for whoever has it.
- **Box refuses to delete, rename or share** through Fly.io's gateway (tried on 31 December). Uploads go to `/upload/files/content`, with `attributes` before `file`.
- **The album is only for the main family.** It is the owner's Box, so other groups' secrets have no business in it.
- **Nog brings his own fonts** in `src/fonts`, because a Sprite has none and the drawing library can't read the web ones.
- **The back of a phone** answers two questions and takes no orders. The Sprite has `sudo` on it, so it must never become a command line.

- **One bot, many Nogs.** A judge won't open a Fly.io account to try him. Each group has its own database file and its own Nog, so there is no query that could mix two groups up. Running your own is still the way to keep your secrets on your own account.
- **Listening is the group's choice.** Off until somebody says yes, and one person can stop it.
- **The page asks who told, too.** People who gave the secret away would otherwise know the answer at once and have nothing left to guess.
- **Strange phones replaced generic spares.** A spare phone pretending to be a real person's would have been a lie about them.
- **Home keeps the phone if there is no room for a Sprite.** A day without a phone is worse than a day without a fork.
- **No framework and no build step.** One optional dependency, `sharp`, which makes the pictures small.

## Where to be careful

- The path that `src/sprites.js` uses on `/.sprite/api.sock` isn't in Fly.io's documentation. It works as of 28 December. Check it first if forking fails.
- The empty phone has no internet and carries no connector labels. Keep it like that. A fork inherits its labels.
- Changing anything in `phone/` needs a new deploy, because phones are copied from a checkpoint.
