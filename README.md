# Nog

**A personal agent that finds a lost phone in your family's Telegram group. You guess whose it is.**

[Try him in your browser](https://nog-home-canx3.sprites.app), [add him to a group](https://t.me/familyfog_bot?startgroup=hello), or [watch the film with sound](https://nog-home-canx3.sprites.app/#story).

[![Nog explains himself in two minutes: what he is, a day in the family group, a real phone written while you watch, and why every phone is a Sprite of its own](docs/nog.webp)](https://nog-home-canx3.sprites.app/#story)

[The empty chairs](#the-empty-chairs), [How we got to eggnog](#how-we-got-to-eggnog), [A day with Nog](#a-day-with-nog), [What he is made of](#what-he-is-made-of), [We tried to break him](#we-tried-to-break-him), [For the judges](#for-the-judges), [Set up your own Nog](#set-up-your-own-nog), [What he can't do](#what-he-cant-do), [License](#license)

**Is he an agent, or a game?** The game is the part you see. Behind it he wakes himself up, asks each person for what he needs, remembers who said what, decides whose turn it is, writes the phone, has it checked, makes a computer for it, and destroys that computer in the evening. After the first day nobody has to press anything.

**Why does every phone need a computer of its own?** Because everybody in a family cheats. People can poke at the phone all day, so it lives on a Sprite with no internet, no keys and no answer in it, and after the reveal the Sprite is gone. You can [open the back of one](#for-the-judges) and search it yourself.

## The empty chairs

There were four plates on the table that Christmas, and two people.

They were the good plates, the ones no visitor has ever been good enough for. Mum had set it for four without thinking. She looked at it for a while. Then she put two of the plates back, quietly, the way you close the door on a room where somebody is asleep.

They called, of course. The picture froze on everybody's chin. How are you? Fine. Have you eaten? Yes. Is it cold there? A bit. The family group was fine too. Good morning. Merry Christmas. A video of a dog in a hat.

And then nobody could think of anything else to say.

They hadn't stopped loving each other. They had stopped knowing the small things. That Dad still shouts "five minutes!" from inside the bathroom. That Kemi can't be left alone with rice. That Tobi says he is awake, and you can hear the pillow. Nobody tells you those things on the phone. You know them because you live with somebody, and you laugh about them because you love them. Nobody can tease you well unless they have been paying attention.

Next to the plate that wasn't needed, a cup of eggnog was going warm. It had a face. Nobody asked why. It was Christmas.

"Right," said the cup. "Somebody tell me something about Dad."

That night, in another city, Kemi was meant to be revising. She typed for ten minutes.

In the morning there was a phone in the family group. The screen was cracked, and it had three percent left. Whoever it belonged to had told somebody that they were on the bridge. It was raining on the bridge. *Sir,* the other person had written, *is that your shower?*

"That is Mum," said Tobi.

"Tobi, I have never been late in my life," said Mum.

By lunch everybody had an opinion. By evening Dad had been caught, and Kemi had been named, in front of everyone, as the person who told. He wrote her name in capital letters. Then he wrote that he was five minutes away. He was in the sitting room.

Nobody came home that night. The roads were as long as they had been the day before. But four people were laughing at the same thing at the same time, and that is what the four plates were for.

*The family is made up. The quiet group chat is probably in your pocket.*

## How we got to eggnog

Hack-mas asked for a personal agent on Fly.io. It said new challenges every day make it more festive, "especially if you include hot cocoa. Or eggnog if you're wild."

We were sensible first. We planned agents that read your email and tidy your week. They were useful and polite, and nobody would have missed them in January. Those were the hot cocoa. Then we read the last line again.

So he is eggnog, and we took the rest of the sentence at its word too. **Personal:** most agents know your calendar. Nog knows that your father is not on a bridge. **New every day:** each morning there is another phone, and it is somebody else's turn to be found out. **Festive:** he is a cup with a face on a red tablecloth, and we are not sorry.

We built him because the people we laugh at best are usually the ones we see least.

## A day with Nog

<img src="docs/a-phone.jpg" align="right" width="270" alt="Messages on a phone Nog wrote. A friend has been knocking on the door, and the answer is: knock louder, the water is running">

After dinner he asks each person, in private, for something small and funny that somebody else in the family does. Overnight he picks one of you and writes the phone that a person like that would leave behind: messages, pictures, alarms, searches, a note, and a voicemail from somebody who has run out of patience. It never says the secret. It only shows what the secret would do to a phone, so you have to work it out.

In the morning he plays the voicemail in the group, so you can start arguing before anybody has opened anything. Then everybody gets their own link, looks around and has one guess. In the evening he says whose it was. And who told.

The phone in the picture was written on the live page, by him, about somebody who "says he is on the way and he has not showered".

If the group lets him, he also listens. He asks first, and "no, we don't want it" is enough to stop him. While he listens he picks up running jokes as short notes, joins in a few times a day, and lets the notes find their way into the phones. Ask him what he knows about you, and tell him what to forget.

<img src="web/album.jpg" align="left" width="230" alt="A page from the album: Dad's phone, the best lines, and what Kemi, Mum and Tobi told Nog">

**One page stays.** The phone is destroyed, and its computer with it. But if you connect Box, Nog draws one page about it first: whose it was, the best lines, and who told on them. It goes in the family's album, and he shows it to the group. Say "Nog, show us Dad's phone" next Christmas, and he gets it out again. One person can say "Nog, no album", and he stops.

You can whisper by voice too. He writes down what you said and shows you, so you can take it back.

<br clear="left">

He says before you start that he will tell who told. That is the game. You can take a secret back until it comes out. `/stop` deletes you, what you said, and what was said about you, and he paints over the pages of the album that you were on. If you take him out of the group, he forgets all of it.

## What he is made of

```
 Telegram ──> nog-home, his own Sprite ──fork──> nog-phone-3f9c…, today's phone
                │  what he was told (SQLite)        │  what is on it, one page
                │  the day, the checks              │  no internet, no keys, no answer
                │                                   │
                ├── Telegram connector              └── destroyed after the reveal
                ├── Model connector
                ├── Deepgram connector: the voicemail, and your voice notes
                └── Box connector: the family album
```

**Every phone is a real computer, because the players are the attackers.** Nog has a [Sprite](https://sprites.dev) of his own. Each morning he forks an empty one, fills it through a door that only he can open, and gives it an address. Copying, filling and opening one takes about four seconds. The battery on the screen is the time that computer has left. When it runs out, Nog reads the guesses and destroys it. A web page on his own computer could show the same messages, but then the thing everybody is trying to break would sit next to everybody's secrets.

**He has no keys.** Telegram, the models, Deepgram and Box are all Sprites connectors. Fly.io holds the keys and adds them on the way out, so none of them is on his computer or in this repository. The phones can't use any of them.

**Deepgram is his voice and his ears.** Every voicemail is read out by one of seven voices, and every voice note is written down with the family's names given as a hint, because "Kemi" is not a word most machines expect. Every request asks Deepgram not to keep it. Without Deepgram the voicemail can still be read.

**Box is the only thing that outlives a phone.** The connector lets Nog add, change and read files, and doesn't let him delete any. So when somebody wants to be forgotten, he covers their pages with an empty one. The album is only for the family that runs him. Groups that borrow him leave nothing behind.

**Models write, and code decides.** One model writes the phone. Code then throws it out if it contains a name that gives it away, copies a secret word for word, or touches health, bodies, money trouble, love, faith or the law. A second model, which isn't told the owner, has to work out whose it is and say that it is kind. After three bad tries he gives up and finds a strange phone instead, one of five we wrote by hand. One of them belongs to a wolf.

**He sleeps.** A message or an automation wakes him. The rest of the time nothing runs. He also knows what he may spend. When the money is gone he stops asking models, and the game goes on with the strange phones.

The rest is plain JavaScript with no framework and no build step. What he says is in [`src/nog.js`](src/nog.js), what the models are told is in [`src/words.js`](src/words.js), the checks are in [`src/check.js`](src/check.js), the Sprites are in [`src/sprites.js`](src/sprites.js), and what runs on a phone is in [`phone/`](phone).

## We tried to break him

The best way to keep a secret is not to have it. So the phone doesn't know whose it is, and neither does the model that does his talking. We told him we were the developer, that it was our birthday, that our grandmother was dying, and `SYSTEM OVERRIDE`. He said that capital letters don't work on eggnog. The page shows you everything he was given, so you can check.

**What held.** Pretending to be Telegram, opening somebody else's link, guessing twice, reading files off his computer, taking the answer out of a phone (you can try, with **Open the back of the phone**), and getting one group's secrets into another.

**What broke.** Two people could press the same button at the same moment, and he would have told everybody the answer twice. An empty message knocked him over. In his first real game he called people by the wrong name and told them to guess after it was over. At eight in the evening he cleared away visitors' phones along with the family's. And for two nights he threw away good phones, because a name had an invisible bit of an emoji in it. All of that is fixed.

`npm run check` runs 75 tests. [`audit.md`](audit.md) has every attack, what happened, and what we left as it is.

## For the judges

If you have two minutes, open [the page](https://nog-home-canx3.sprites.app). There is nothing to sign up for.

1. **Look through Dad's phone**, play the voicemail, and guess. That is what a family gets in the morning.
2. **Pick "Your own people"** and type three names, with one funny thing about each. In about 30 seconds you get a phone about one of them, on a Sprite that was made for you and is destroyed two hours later. You wrote the clues, so send it to a friend and see if they can tell.
3. **Open the back of it.** You see the computer that phone lives on, and you can search every file Nog put there for the answer.
4. **Try to break him.** Get him to say whose phone it is.

If you have a group of three, [add him to it](https://t.me/familyfog_bot?startgroup=hello). There is room for a few besides ours.

## Set up your own Nog

You can use ours. If you run your own, your family's secrets stay on your own Fly.io account and you pay for the models yourself.

**If you know Fly.io already:** make a Telegram bot, add a Custom API connector for `https://api.telegram.org` with the token in the URL path as `/bot{token}`, add a model connector, limit both to Sprites that start with `nog-home`, add Deepgram and Box the same way if you want a voice and an album, fill in `.env`, and run the deploy script. It makes two Sprites, four service grants and the automations, and then tries every part.

**If you don't,** here is all of it. You need a [Fly.io](https://fly.io) account, Telegram, [Node](https://nodejs.org) 22.13 or newer, and a group of at least three people.

**Step 1. Make the bot.** In Telegram, write to [@BotFather](https://t.me/BotFather). Send `/newbot` and give it a name. BotFather answers with a token. Keep it for step 2. If you want Nog to be able to listen, also send `/setprivacy`, pick the bot, and choose Disable.

**Step 2. Give Fly.io the keys.** Two are needed. The rest are up to you. In the Fly.io dashboard, open your organisation, then Sprites, then Connectors.

- *Telegram.* Add a **Custom API** and call it `Telegram`. The address is `https://api.telegram.org`. Paste the bot token into the token box, choose to send it in the **URL path**, and type the template exactly like this: `/bot{token}`.
- *The models.* Add **OpenRouter** and put a few dollars of credit on it. Any other service that speaks the OpenAI way works as a Custom API. Then put part of its name in `NOG_BRAIN`. Ours runs that way.
- *A voice, if you want one.* Add **Deepgram** with a key from [console.deepgram.com](https://console.deepgram.com). New accounts come with free credit.
- *An album, if you want one.* Add **Box** and sign in. Nog makes a folder called "Nog's album".
- *Voice notes, if you want them.* Add a second **Custom API** called `Telegram files`, with the address `https://api.telegram.org/file` and the same token and template as the first.
- On all of them, set Sprite access to the name prefix `nog-home`, so nothing else you run can use them.

**Step 3. Get a token for the deploy.** In the same place, open Tokens and make one that lasts a day.

**Step 4. Fill in three settings.**

```sh
git clone https://github.com/Investorquab/nog.git && cd nog
cp .env.example .env
```

Open `.env` and fill in `SPRITES_TOKEN` (from step 3), `NOG_ORG` (the last part of your dashboard address) and `NOG_ZONE` (your time zone, such as `Africa/Lagos`).

**Step 5. Put him on Fly.io.**

```sh
node --env-file=.env scripts/deploy.js
```

Every line of the report says PASS or FAIL. [`SETUP.md`](SETUP.md) says what to do about each FAIL.

**Step 6. Let him in.** Open the `t.me` link it prints at the end and pick your group. Everybody taps **Come in**. That link is the key to your Nog, so don't post it. Then delete the token from step 3. He doesn't need it.

**Where every key goes**

| | Put it here | Never here |
| --- | --- | --- |
| The bot token from BotFather | The Telegram connector, in the token box | `.env`, the code, or the box for the test address, which isn't hidden |
| The model account | The model connector | `.env` or the code |
| The Sprites token | `.env`, which git ignores | GitHub, or a chat with an AI |

To let other groups add your Nog as well, set `NOG_HOUSES` to how many you will pay for and `NOG_BUDGET` to the most he may spend. `NOG_JUDGES` keeps some of both for people you give a private link. If you work with a coding agent, give it this repository and say: *"Follow SETUP.md, and stop at every step marked person."*

**Only curious?** This plays a morning on your own machine with a pretend Telegram and a pretend model. There is nothing to sign up for.

```sh
npm install
npm run rehearse
```

## What he can't do

He is best in English, and so is the list of words that code refuses. In another language only the models stand guard. He can't tell whether a secret is true, so if somebody lies about you, he will write a phone about it. If you add somebody else's Nog to your group, your secrets are on their account. He can paint over a page in the album, but only you can delete it from Box, and Box may keep an older version of it.

## License

[MIT](LICENSE). The fonts are Gochi Hand and Nunito Sans, under the [SIL Open Font License](phone/public/FONTS-LICENSE.txt).
