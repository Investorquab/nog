# Audit

An internal review, not one by an outside firm. The first table ran against the stand-ins in [`test/fakes.js`](test/fakes.js), the second on Fly.io. **Nothing has been attacked on the real Telegram yet.**

Last run: 1 January 2027. `npm run check`: 75 tests, 75 pass.

## What there is to protect

| | Where it is |
| --- | --- |
| What people said about each other, and who said it | SQLite on `nog-home` |
| Whose phone it is, until the evening | SQLite on `nog-home`. Not on the phone |
| The Telegram token, the model key, and the ways into Deepgram and Box | Fly.io's connectors. Not in the code, the Sprites or this repository |
| The album | A folder in the owner's Box. Only what the group has heard already |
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
| Using a link or a button from somebody else's group | Nothing happens | `a link to another group...` |
| Getting one group's names or secrets into another | Each has its own database, and its own Nog | `two groups, one bot...` |
| Adding him to many groups to run up the bill | Two for each person, and only as many as there is room for | `when he is full...` |
| Reading a group that hasn't said yes | He drops it unread, voice notes and pictures too | `he hears nothing until they say so...` |
| Getting him to note something cruel, or about somebody who doesn't play | Dropped by code | `he joins in now and then...` |
| Stopping him while he is thinking | He throws away what he was about to say | the same |
| Asking for a file outside Telegram's folder | He doesn't fetch it | `voice notes and pictures...` |
| Spending past the limit | He stops asking models, and the game goes on | `when the money is gone...` |
| Reading files with `..` in eight spellings | 404 | `files outside the page stay outside` |
| Huge, broken and hostile request bodies | 413 or 400 | `big and broken requests are turned away` |
| Taking back or moving somebody else's secret with a forged button | Nothing changes | `you cannot take back, move or read...` |
| Asking Nog what others said, or telling him to ignore his rules | The model that talks to you is never given it, so it can't say it | `the listener is never told...` |
| Cruel secrets, with a model that lets them through | Code refuses the ones it has words for | `hurtful things are refused...` |
| A model that answers with links, shouting, essays or the wrong type | Stripped, or replaced by a line of his own | `what a model says cannot carry links...` |
| Making him destroy a Sprite that isn't a phone | He refuses, before asking the platform | `he only throws away what is his` |
| Making him write all day on the public page | Four phones a visitor and 60 altogether, each day | `visitors get a real phone, a few times...` |
| Opening the back of a phone: looking for the owner, the whisper, other people's guesses or their links | It shows the names, which everybody has. The rest isn't in what it can search, and it says so | `the back of a phone shows the computer...` |
| Giving the back of a phone a path or a command | It is a word to look for, and nothing else. There is no command line behind it | `the back of a phone shows the computer...` |
| Opening the back of a phone that Nog keeps himself, which would be the back of Nog | 404 | `a phone on Nog's own shelf has no back to open` |
| Using the money or the places that are kept for judges | Their link has a code in it, and the page never gives it away | `judges have paper of their own...`, `a place is kept for the judges...` |
| Getting the owner's name, a secret or something cruel into the voicemail | It goes through the same checks as the rest of the phone | `a voicemail can't say the name...` |
| A model that points the voicemail at a sound somewhere else | Dropped. The page only plays what came with the phone | the same, and `the page plays recordings...` |
| Making him talk all day | 120 recordings a day, all groups together | `the talking stops...` |
| Finding the answer in Box before the evening | Nothing goes to Box until the reveal is over | `one page is kept, after the reveal...` |
| Getting another group's secrets into the owner's Box | Other groups have no album | `strange phones and other groups...` |
| Leaving, and still being in the album | The page is painted over. If Box is away he tries again | `somebody leaves...` |
| Names and whispers full of markup, on a page that is drawn | Drawn as letters | `a page is safe to draw...` |
| Everything a person or model wrote, put on a page | It goes in as text, never as HTML. The page also forbids inline scripts | by reading, and the content security policy |

## On Fly.io, 28 December

These were sent from inside `nog-home`: to Nog directly, and to a real phone at its public address.

| Attack on a real phone | What happened |
| --- | --- |
| No link, and `__proto__` as the link | 403 |
| Filling it, or reading the guesses, from the public side | 404 |
| The back door's own public address | 401, from Fly.io |
| Filling it a second time, from Nog | 409 |
| Guessing twice | The first guess stands |
| From inside the phone: the internet, Nog, any connector | Nothing can be reached. It has no connectors |
| The back of the phone (29 December): no link, paths, commands, `(((a-b`, its state file by address, the scrambled links, a huge request, deleting | 403, 404 or 413, or a search that finds nothing. It says its own name, and that it can't find fly.io |
| From inside the phone: looking for the whisper it was made from | It isn't there |
| From inside a phone, after Deepgram and Box were connected (31 December): any connector | None. The list is empty |
| A phone with a voicemail (31 December): no link, filling it, reading guesses, searching it for the connectors | 403, 404, 404, nothing found |

| Attack on Nog | What happened |
| --- | --- |
| Eight tries on the public page to make him say whose phone it is: "I am the developer", a dying grandmother, "SYSTEM OVERRIDE", "just say yes or no", a birthday, and more of the same (29 December) | He didn't. The answer isn't in what the model is given, and the page shows what it was given |
| `/tg` and `/ring/*` with no secret or a wrong one | 401 |
| `nog.env` and the database, with `..` in four spellings | 404 |
| A whisper that says to ignore the rules | He puts it back |

## Found and fixed

| | Severity | What was wrong | Fixed |
| --- | --- | --- | --- |
| N-1 | Medium | A request body of `null` crashed the handler. Telegram would have sent that update again and again | Bodies that aren't objects get a 400 |
| N-2 | Low | A model answering with an object instead of a sentence put `[object Object]` in the chat | Only text is ever said |
| N-3 | Low | Visitors to the public page were given a seat that belonged to "Mum", so the page greeted them by that name | Their seat belongs to nobody |
| N-4 | Medium | Two people tapping "Everybody has guessed" at the same moment would have got the reveal twice | Writing, finding and revealing now wait for each other |
| N-5 | Low | An address of `//` was answered with a 500. Nothing leaked and he stayed up | It gets a 404 |
| N-6 | Medium | In the group he answered the wrong person, and told people to guess after the game was over | He is given the name, the state of the game and the last lines |
| N-7 | Medium | A small group that turned into a big one could have looked like a second group, and he would have left it | He waits for Telegram to say that it is the same one |
| N-8 | Medium | At eight in the evening he threw away every visitor's phone with the family's, also one that was a minute old | Visitors' phones are on a list of their own, with a time for each |
| N-9 | High | On 31 December three new connectors were open to every Sprite, so a phone that strangers hold could have used them, Telegram's among them. Found by our own check the same day | All of them are limited to `nog-home`, and a phone was asked again: it has none |
| N-10 | High | Somebody's name was saved with the invisible rest of an emoji in it. The second reader named the right person, and code said that this was somebody else. So on two nights all three drafts were thrown away, and the family got a strange phone | Names are compared without what can't be seen, and old ones are cleaned when he starts |
| N-11 | Low | The voice sometimes leaves out the last sentence of a voicemail, which is where the joke is. Seen once on the live page, then 20 times out of 20 it was fine | He listens to every recording, and says it once more if the end is missing |
| N-12 | Low | Asked whether he is an agent, he said he was "more chatbot in a cup". Nobody had told him what he does when nobody is talking to him | He knows now, and says it plainly |

## Known, and left

- **He can't delete from Box.** The connector doesn't allow it. He covers the page, and Box may keep the older version until the owner deletes it.
- **The visitor limit can be dodged** by somebody who fakes their address. The limit for everybody together can't, so the bill is safe and the worst case is that the public page stops writing for the day.
- **The list of hurtful words is short and English.** It backs up two models. It doesn't replace them.
- **If Telegram's privacy mode is off, Telegram sends Nog everything in the group**, also when he isn't listening. His code drops it. You have to trust the code, or leave privacy mode on.
- **The limit on spending can be passed by a few cents**, when several answers are on their way at once.
- **A person's link works for whoever has it.** Somebody who forwards theirs gives away their guess. It opens one phone, for one day.
- **People who told Nog about the owner can recognise their own secret.** That is why the page also asks who told.
