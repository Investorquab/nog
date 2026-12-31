# Set Nog up

For a person, or for a coding agent working for one. Steps marked **person** need somebody who is signed in.
Never paste a token into a chat with an agent. Put it in the Fly.io dashboard or in `.env`.

You need a Fly.io account, Telegram, Node 22.13 or newer, and a Telegram group with at least three people in it.

1. **Person.** In Telegram, send `/newbot` to [@BotFather](https://t.me/BotFather). Call it Nog. If you want him to be able to listen, send `/setprivacy`, pick the bot and choose Disable. He still asks the group first, and drops everything until they say yes. If you leave it on, a group that wants him to listen has to make him an admin.
2. **Person.** In the Fly.io dashboard, open Connectors and add the first two. The others are optional.
   - **OpenRouter.** The one Fly.io manages needs no key, but it needs credit. Any other service that speaks the OpenAI way works too, as a Custom API: put part of its name in `NOG_BRAIN`, and models it has in `NOG_WRITER`, `NOG_LISTENER`, `NOG_TALKER` and `NOG_PAINTER`.
   - **Custom API**, called `Telegram`, with the address `https://api.telegram.org`. Put the bot's token in the URL path, with the template `/bot{token}`, typed exactly like that. If you test it, the test address is `https://api.telegram.org/getMe`. Never type the token into the test address: that box isn't hidden.
   - Optional, for a voice: **Deepgram**, with a key from console.deepgram.com. He reads the voicemails out, and writes down voice notes.
   - Optional, for the album: **Box**. Sign in when it asks. He makes a folder called `Nog's album` and only writes in that. `NOG_ALBUM=no` turns it off.
   - For all of them, set Sprite access to the name prefix `nog-home`, so no other Sprite can use them.
   - Optional, for voice notes and pictures: another **Custom API** called `Telegram files`, with the address `https://api.telegram.org/file`, the same token and the same template. Not tried on the real Telegram yet.
3. **Person.** At `fly.io/dashboard/YOUR-ORG/sprites/tokens`, create a token that expires in a day.
4. `cp .env.example .env`, then fill in `SPRITES_TOKEN`, `NOG_ORG` and `NOG_ZONE`. `NOG_HOUSES` lets other groups add him too, and `NOG_BUDGET` is the most he may spend.
5. `node --env-file=.env scripts/deploy.js`

It makes two Sprites, `nog-home` and `nog-phone`, and then tries everything for real. Each line says PASS or FAIL.

6. **Person.** Open the `t.me` link it prints at the end, on your phone, and pick the family group. That link is the key to your Nog, so don't post it.
7. Everybody in the group taps **Come in**, says what the family calls them, and tells Nog something about somebody else. When three secrets are in, he offers to find the first phone straight away.
8. Delete the token from step 3. Nog doesn't use it.

Running step 5 again updates him. He keeps his family and their secrets.

## When something says FAIL

| It says | Do this |
| --- | --- |
| Telegram: can't see a connector | Check that Sprite access on the connector allows `nog-home` |
| Telegram: 404 Not Found | The token isn't in the path. The template must be exactly `/bot{token}` |
| Models: can't see a connector | The same check, on the model connector. `NOG_BRAIN` must be part of its name |
| Writer, or Pictures | That model isn't available to you. Set `NOG_WRITER` or `NOG_PAINTER` to another one, and run step 5 again |
| Voice | Deepgram has no credit left, or the key is wrong. Voicemails can still be read |
| Album | Sign in to Box again on the connector. Pages wait for two days |
| Phones: free_plan_limit | There is no room for a third Sprite. Nog still works, and keeps each phone on his own Sprite |

## Talking to him

In the group, say it however you like. He understands plain words when you answer him or tag him, and anything with his name in it if he can hear the group.

| In the group | |
| --- | --- |
| "yes, listen" or "no, turn it off" | He starts or stops listening |
| "Nog, what do you know about us" | Everything he has noticed, with numbers |
| "forget number 3", "forget all of it" | It is gone |
| "Nog, show us Dad's phone", "show us the album" | A page from the album |
| "Nog, no album", "Nog, keep the album" | He stops keeping pages, or starts again |
| "find us a phone", "we have all guessed" | He starts the first game, or gives the phone back |

| In private | |
| --- | --- |
| Anything funny about somebody in the family | He keeps it until it comes out |
| `/secrets` | What you have told him, with a button to take each one back |
| `/stop` | He forgets you, what you said, and what was said about you |

To see what he has been doing, open `nog-home` in the dashboard and read the log of the service called `http`.
To ring his alarm clock by hand, inside `nog-home`: `cd ~/nog && node --env-file=nog.env src/ring.js morning again`. The bells are `night`, `morning`, `nudge` and `evening`. They are for your own family. `tick` does whatever is due in every group.

## Remove him

Delete the Sprites `nog-home` and `nog-phone` in the dashboard, the four service grants that start with `nog-`, and the connectors. That deletes everything he knew, except the album. That is a folder in your Box, and only you can delete it.
