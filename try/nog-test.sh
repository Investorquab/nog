#!/usr/bin/env bash
# The first real test of Nog. Run it from any Linux or Mac terminal:
#   bash try/nog-test.sh YOUR-FLY-ORG
# If a connector is limited to a label, pass it along: NOG_LABELS="some-label" bash try/nog-test.sh YOUR-FLY-ORG
# It makes one Sprite called nog-home, checks the connectors, writes a few phones, then copies the
# Sprite and throws the copy away. It asks for no keys and stores none.
set -u
ORG=${1:-}; case "$ORG" in ''|*[!a-z0-9-]*) echo "Usage: bash nog-test.sh YOUR-FLY-ORG   (the last part of your Fly.io dashboard address)"; exit 2;; esac
OUT="nog-test-$(date +%H%M).txt"; COPY="nog-day-test-$RANDOM"
fly() { ssh -o StrictHostKeyChecking=accept-new "$ORG@sprites.dev" "$@"; }
say() { echo "$*" | tee -a "$OUT"; }
[ -e ~/.ssh/id_ed25519 ] || [ -e ~/.ssh/id_rsa ] || { echo "Making an SSH key for this computer."; ssh-keygen -q -t ed25519 -N '' -f ~/.ssh/id_ed25519; }
echo "If Fly shows a link and a code, open the link and type the code. Only the first time."
fly sprite list || { say "FAIL  could not log in to $ORG"; exit 1; }
if fly sprite get nog-home >/dev/null 2>&1; then say "PASS  nog-home is already there"
elif fly sprite create nog-home; then say "PASS  made nog-home"; else say "FAIL  could not make nog-home"; exit 1; fi
# Who may use a connector is decided by labels in some organizations. Ours are nog-home, plus any in NOG_LABELS.
for L in nog-home ${NOG_LABELS:-}; do fly sprite label add "$L" nog-home >>"$OUT" 2>&1 || say "FAIL  could not add the label $L"; done
echo "Asking the models to write phones. This takes a few minutes."
ssh -T -o StrictHostKeyChecking=accept-new "nog-home--default--$ORG@sprites.dev" 'bash -s' <<'INSIDE' 2>&1 | tee -a "$OUT"
#!/usr/bin/env bash
# Runs inside the Sprite. Checks the two connectors, then asks a few models to write a phone.
# Holds no keys. The gateway adds them on the way out.
set -u
ok()  { echo "PASS  $*"; }
bad() { echo "FAIL  $*"; }
command -v jq >/dev/null || { sudo apt-get update -qq && sudo apt-get install -y -qq jq; } >/dev/null 2>&1
command -v jq >/dev/null || { bad "jq is missing and would not install"; exit 0; }

LIST=$(curl -sS -m 20 "${NOG_LIST:-http://sprite.internal/v1/gateway/list}")
base() { jq -r --arg n "$1" '[.connections[]? | select(((.provider // "") + " " + (.name // "") + " " + (.display_name // "") + " " + (.connection_name // "")) | ascii_downcase | contains($n)) | .gateway_base_url | select(. != null)][0] // empty' <<<"$LIST"; }

TG=$(base telegram)
if [ -z "$TG" ]; then bad "telegram: this Sprite cannot see a connector called telegram"
else
  ME=$(curl -sS -m 20 "${TG%/}/getMe")
  if [ "$(jq -r '.ok // false' <<<"$ME" 2>/dev/null)" = true ]; then ok "telegram: talking to @$(jq -r .result.username <<<"$ME")"
  else bad "telegram: $(head -c 200 <<<"$ME")"; fi
fi

AI=$(base openrouter)
[ -z "$AI" ] && { bad "openrouter: this Sprite cannot see the connector"; exit 0; }

read -r -d '' HOW <<'T'
You are Nog. You run a small game for one family. Every morning you "find" a lost phone and the family guesses which of them it belongs to. You write what is on the phone.

Write like the funniest aunt at the table, not like a writer. Real phones are not witty. They are funny because the owner is being completely serious.

Rules:
1. Never copy a secret. Show what it would leave behind on a phone. Secret: "he is always late". Phone: a message that says "I am on the bridge", and the reply "Sir, I can hear your shower".
2. Small and exact beats big. "red pot 28cm price" is funny. "a cooking disaster" is not.
3. Nobody on the phone knows they are funny. No jokes, no puns, no exclamation marks, no emoji, no narrator.
4. Let things get worse down the list. The last line should be the best one.
5. Put in one thing that could belong to somebody else in the family.
6. Never use the owner's name, or call them mum, dad, son or daughter, anywhere.
7. Tease habits only. Never looks, weight, money, health, faith or anybody's marriage. Do not make up a serious fact about a real person.
8. Everyday words. Lines under 12 words.

Answer with JSON only, in this shape:
{"messages":{"with":"who","lines":[{"from":"them|me","text":""}]},"alarms":[{"time":"5:00","label":"","on":false}],"searches":[""],"note":{"title":"","text":""},"photos":[{"shows":"one plain thing a person could draw","caption":""}]}
7 to 9 message lines, 4 or 5 alarms, 5 or 6 searches, 3 photos.
T
read -r -d '' HOUSE <<'T'
The family: Mum, Dad, Kemi (19), Tobi (24, lives in Leeds).
Tonight's phone belongs to Mum. The secrets people whispered about her:
- She has kept the good plates for visitors since 2009. No visitor has ever been good enough.
- Her voice notes are four minutes long and the first three are greetings.
- She says "I am not sleeping, I am resting my eyes" and then answers questions about the film wrongly.
T
ask() { # model, system, user
  jq -n --arg m "$1" --arg s "$2" --arg u "$3" '{model:$m,max_tokens:6000,system:$s,messages:[{role:"user",content:$u}]}' |
  curl -sS -m 150 "${AI%/}/v1/messages" -H 'content-type: application/json' -H 'anthropic-version: 2023-06-01' -d @-; }
text() { jq -r '[.content[]? | select(.type=="text") | .text] | join("")' 2>/dev/null; }

n=0
for M in ${NOG_MODELS:-anthropic/claude-haiku-5.5 z-ai/glm-5.3:free particle-ai/particle-1:free google/gemma-4-31b-it:free}; do
  R=$(ask "$M" "$HOW" "$HOUSE"); PHONE=$(text <<<"$R" | sed -n '/{/,$p' | sed '/^```/d')
  if ! jq -e '(.messages.lines|length>=5) and (.alarms|length>=3) and (.searches|length>=4) and (.photos|length>=2) and (.note.text|length>0)' >/dev/null 2>&1 <<<"$PHONE"; then
    bad "$M: no usable phone. $(jq -r '.error.message // empty' <<<"$R" 2>/dev/null | head -c 160)"; continue; fi
  n=$((n+1))
  G=$(ask "$M" "You found a phone. Read it and guess whose it is. Answer with one name only: Mum, Dad, Kemi or Tobi." "Mum guards the kitchen and the visitors. Dad is always late. Kemi is 19 and cannot cook. Tobi is 24 and sleeps till noon.
$PHONE" | text | tr -d '[:space:].')
  ok "$M: wrote a phone. A second reader guessed: ${G:-nothing} (it is Mum's)"
  echo "----- PHONE by $M"; jq . <<<"$PHONE"; echo "-----"
done
[ $n -gt 0 ] && ok "openrouter: $n phone(s) written" || bad "openrouter: no model wrote a phone"
INSIDE
if fly checkpoint nog-home nog-test-point >>"$OUT" 2>&1 || fly checkpoint list nog-home 2>/dev/null | grep -q nog-test-point; then
  A=$(date +%s)
  if fly fork nog-home nog-test-point "$COPY" >>"$OUT" 2>&1; then
    say "PASS  copied the Sprite in $(( $(date +%s) - A )) seconds"
    if fly sprite delete "$COPY" >>"$OUT" 2>&1; then say "PASS  threw the copy away"; else say "FAIL  the copy $COPY is still there. Delete it in the dashboard"; fi
  else say "FAIL  could not copy the Sprite"; fi
else say "FAIL  could not save a checkpoint"; fi
echo; echo "Done. Everything is in $OUT"; grep -E '^(PASS|FAIL)' "$OUT"
