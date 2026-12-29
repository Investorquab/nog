# Nog

Every night your family whispers secrets to Nog. Every morning he finds a phone, and you guess whose it is.

| | | |
| --- | --- | --- |
| ![A pretend phone with five apps and three percent of battery](docs/screenshots/phone.png) | ![Messages in which somebody is on the bridge, and also in the shower](docs/screenshots/messages.png) | ![The evening, when Nog says who told him what](docs/screenshots/reveal.png) |

Nog lives in a family's Telegram group. After dinner he asks each person, in private, for something small and funny that somebody else in the house does. At night he turns what he heard about one of you into a pretend phone: the messages, pictures, alarms, searches and notes that a person like that would leave behind. In the morning everybody looks through it alone and gets one guess. In the evening he says whose it was. And who told.

> Kemi told me: "He says 5 minutes away when he is still in the bathroom."

It is for people who love each other and no longer live in the same house, whose group chat has turned into good mornings and forwarded videos.

**Where it is today.** The [public page](https://nog-home-canx3.sprites.app) runs on Fly.io: type in three of your own people, and about 30 seconds later there is a phone about one of them, on a Sprite of its own. In Telegram, one person has played a first game with three accounts. No real family has played a day with him yet. [`handover.md`](handover.md) says exactly what has been tried and what hasn't.

Being built for [Fly.io Hack-mas](https://fly.io/hackmas/).

## Try it on your own machine

Node 22.13 or newer. Nothing to sign up for.

```sh
npm install
npm run rehearse
```

That plays a morning with a pretend Telegram and a pretend model, and prints the address of the page and of a phone.

## Set up your own Nog

He runs on your own Fly.io account, so your family's secrets stay with you. You need Fly.io, Telegram, Node 22.13 or newer, and a group of at least three people.

1. **Make a bot.** Send `/newbot` to [@BotFather](https://t.me/BotFather) in Telegram, and keep the token it gives you.
2. **Add two connectors** in the Fly.io dashboard, both with Sprite access set to the name prefix `nog-home`:

   | | Telegram | The models |
   | --- | --- | --- |
   | Kind | Custom API, called `Telegram` | OpenRouter, with some credit |
   | Address | `https://api.telegram.org` | |
   | Where the token goes | URL path, with the template `/bot{token}` | |

3. **Make a Sprites token** for your organisation in the dashboard. A day is long enough.
4. **Fill in the settings and deploy:**

   ```sh
   cp .env.example .env     # then fill in SPRITES_TOKEN, NOG_ORG and NOG_ZONE
   node --env-file=.env scripts/deploy.js
   ```

   It tries every part for real, and each line says PASS or FAIL.
5. **Open the `t.me` link it prints**, and pick your group. Everybody taps **Come in**, and he takes it from there.

To let other groups add your Nog as well, set `NOG_HOUSES` and a `NOG_BUDGET`. You can also choose when he tells everybody whose phone it was (`NOG_EVENING`), your time zone (`NOG_ZONE`) and which models write (`NOG_WRITER` and others). How he talks is in [`src/words.js`](src/words.js), in plain English.

Using a coding agent? Give it this repository and say: *"Follow SETUP.md, and stop at every step marked person."* [`SETUP.md`](SETUP.md) also says what to do about each FAIL, and how to remove him.

## How it works

```
 Telegram ──> nog-home, his own Sprite ──fork──> nog-phone-3f9c…, today's phone
                │  what he was told (SQLite)        │  what is on it, one page
                │  the day, the checks              │  no internet, no keys, no answer
                │                                   │
                ├── Telegram connector              └── destroyed after the reveal
                └── Model connector
```

**A phone is a computer.** Each morning's phone is a fork of an empty one, with an address of its own. It is filled once, through a service only Nog's Sprite has a grant for. Its battery is the time left until the reveal. When it runs out, Nog reads the guesses and destroys the Sprite.

**The phone doesn't know whose it is.** It holds what is on the screen, the names, and a hash of each person's link. Somebody who took the whole Sprite apart would not find the answer in it.

**He sleeps.** Telegram wakes him with a message, and automations wake him for the night, the morning, the afternoon and the evening. In between nothing runs.

**There are no keys in it.** The Telegram token and the model account are in Fly.io's connectors. Nog can fork and destroy Sprites labelled `nog-phone`, through service grants, and nothing else.

**One bot can live in several groups.** Each group gets a Nog with a database of its own, and nothing goes from one to another. Each has its own clock, taken from the phones people guess on. This is off until you say how many groups you want to pay for (`NOG_HOUSES`).

**He knows what he may spend.** Every answer from a model says what it cost. When `NOG_BUDGET` is used up he stops asking models, and finds phones that are written already.

### If you let him listen

He asks the group when he moves in, and anybody can answer in plain words: "yeah go on", "no we don't want it", "Nog, stop listening". One person is enough to stop him. You can tell him in private too, and then he tells the group.

- Off is how he starts. He then only takes in what is said to him.
- While he listens, he holds the last 40 lines in memory and never writes them down.
- What he keeps is up to eight short notes about each person, such as "Says he'll eat anything, then rejects every suggestion". Ask him what he knows, and tell him what to forget.
- Those notes turn up in the phones, and he joins in at most five times a day.
- Take him out of the group and he deletes everything.

### How a phone gets written

1. Nog picks somebody he has heard something about, and not the same person two days running if he can help it.
2. A model writes the phone. It is told never to repeat a secret, only to show what it would leave behind.
3. Code checks it: the right parts, no name that gives it away, no six words in a row copied from a secret, nothing about health, bodies, money trouble, love, faith or the law.
4. A second model, which isn't told the owner, has to work out whose it is and say that it is kind.
5. If any of that fails he writes it again, twice at most. Then he gives up and finds a strange phone instead, one of five written by hand. The secrets are kept for another night.

Models write, read and draw. Code decides.

### If something goes wrong

- No room for another Sprite: Nog keeps the phone on his own, and the day goes on.
- The model is down: he still takes secrets, and asks with buttons who they are about.
- He is cut off in the middle of the reveal: he carries on from the line he had reached.
- Nobody told him anything: he finds a strange phone. It might be a wolf's.

## What he does with a secret

- He tells you before you start that he will say who told. That is the game.
- You can take a secret back until it comes out. `/secrets` lists yours.
- `/stop` deletes you, what you said, what was said about you and what he noticed about you, even on the day it is your phone.
- Secrets that have come out are deleted after 60 days.
- What you write goes to the model through your own model connector. It is stored nowhere but on your own Sprite.

## What is in here

| | |
| --- | --- |
| [`src/nog.js`](src/nog.js) | What he says, and when |
| [`src/ears.js`](src/ears.js) | What he hears in the group, and what he remembers |
| [`src/street.js`](src/street.js), [`src/purse.js`](src/purse.js) | Several groups with one bot, and what he may spend |
| [`src/words.js`](src/words.js) | What the models are told. The comedy is in here |
| [`src/author.js`](src/author.js), [`src/check.js`](src/check.js) | Writing a phone and checking it |
| [`src/sprites.js`](src/sprites.js) | Forking and destroying phones |
| [`phone/`](phone) | Everything that runs on a phone's Sprite |
| [`strange/`](strange) | The five phones written by hand |
| [`web/`](web), [`src/demo.js`](src/demo.js) | The public page |
| [`scripts/deploy.js`](scripts/deploy.js), [`src/doctor.js`](src/doctor.js) | Putting him on Fly.io, and trying every part |
| [`test/`](test) | A whole day, and people trying to break it |
| [`audit.md`](audit.md) | What was attacked, what broke, what is left |

`npm run check` reads every file for mistakes and stray keys, then runs the tests.

## Limits

- If you add somebody else's Nog to your group, your secrets are on their account. Run your own if that matters to you.
- Voice notes and pictures need a second connector. That part passes its tests and has not been tried on the real Telegram yet.
- He is best in English. The checks for hurtful words are English only, so in another language only the models stand guard.
- He can't tell whether a secret is true. If somebody lies about you, he will write a phone about it.

## Thanks

The fonts are Gochi Hand and Nunito Sans, under the [SIL Open Font License](phone/public/FONTS-LICENSE.txt). The code is under the [MIT License](LICENSE).
