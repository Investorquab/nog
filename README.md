# Nog

Every night your family whispers secrets to Nog. Every morning he finds a phone, and you guess whose it is.

The phone is pretend. Nog fills it with messages, pictures, alarms and searches made out of what your family told him about each other. In the evening he says whose it was, and who told.

**Status: day one.** So far there is a prototype you can play and a test that checks the parts Nog needs on Fly.io. The bot is not built yet.

- [`prototype/index.html`](prototype/index.html): one day with a made-up family. Open it in a browser.
- [`try/nog-test.sh`](try/nog-test.sh): makes one Sprite, talks to Telegram and a few models through connectors, then copies the Sprite and throws the copy away.

```sh
bash try/nog-test.sh YOUR-FLY-ORG
```

It holds no keys. The Telegram token and the model account stay in Fly.io's connectors.

Being built for [Fly.io Hack-mas](https://fly.io/hackmas/).
