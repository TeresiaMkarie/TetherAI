# PredictVerse AI — Weekend Hackathon MVP

Scope for 24–48h: **one P2P prediction room where an on-device AI assistant answers football
questions and shares its answer with the whole room.** Everything else in the original prompt
(watch parties, device delegation, translation, leaderboards) is a stretch goal, listed at the
bottom.

## Why this architecture

- Hermes (React Native's JS engine) doesn't support raw UDP, so Hyperswarm can't run on the
  main RN thread. Holepunch's answer is `react-native-bare-kit`: a second JS runtime (Bare)
  running in a worker thread, which is where Hypercore/Hyperswarm/Autobase code lives.
- QVAC ships native Expo support directly, so AI inference runs on the *main* RN thread — no
  Bare needed for that part.
- The two threads talk over `bare-rpc`. Think of Bare as "the networking sidecar" and RN as
  "the UI + AI brain."

```
┌─────────────────────────────┐        RPC        ┌──────────────────────────────┐
│   React Native / Expo (UI)  │ <----------------> │   Bare thread (backend.mjs)  │
│   - Chat & prediction UI    │                     │   - Hyperswarm room join     │
│   - @qvac/sdk inference     │                     │   - broadcasts/receives msgs │
└─────────────────────────────┘                     └──────────────────────────────┘
```

## Setup (do this first, before the clock starts on features)

```bash
git clone https://github.com/holepunchto/bare-expo.git predictverse-mobile
cd predictverse-mobile
npm install
npm install @qvac/sdk
```

Copy the files from this scaffold in:
- `backend/backend.mjs` → into the template's `backend/` dir (replace the sample one)
- `backend/rpc-commands.mjs` → same folder
- `app/index.tsx` → replace the template's `app/index.tsx`

You need a **physical Android or iOS device** for both Bare and QVAC — neither runs in Expo Go
or a simulator's JS-only mode reliably; use `expo-dev-client` and `npm run android` / `npm run ios`.

Pick a small model for the hackathon so load time doesn't kill your demo — `LLAMA_3_2_1B_INST_Q4_0`
from QVAC's registry is a reasonable default; swap for a bigger one later if the device handles it.

## 48-hour timeline

**Hours 0–4 — Plumbing**
- Get `bare-expo` template building and running on two physical devices.
- Confirm RPC round-trip: tap button on device A, see a `console.log` fire in device B's Bare thread.

**Hours 4–10 — P2P chat**
- Wire `backend.mjs` (provided) — join a Hyperswarm topic from a room code, broadcast/receive
  chat messages.
- Build minimal chat UI: room code input, message list, text input.
- Get two physical devices chatting P2P. This is your first real demo milestone — don't skip
  celebrating it, it's the hardest infra part.

**Hours 10–16 — QVAC integration**
- Load model on app start (show a loading spinner — cold load can take a few seconds).
- Add an "Ask AI" input in the chat UI. On submit: run `completion()` locally, then send the
  result through the same RPC channel as a chat message tagged `sender: 'AI'`.
- Test the offline claim: put the device in airplane mode, confirm the AI still answers
  (P2P sync will just queue until reconnected).

**Hours 16–22 — Predictions**
- Add a simple prediction form (winner / score) that posts as a structured message over the
  same P2P channel, rendered distinctly in the chat/room view.
- Manually trigger scoring after "match ends" (a button is fine for a demo — don't build a
  live score feed unless you have time to spare).

**Hours 22–30 — Leaderboard + polish**
- Tally points locally from received prediction + result messages, render a simple ranked list.
- Cut anything not working reliably. A clean 3-feature demo beats a shaky 6-feature one.

**Remaining time — pitch prep**
- Script the live demo: two phones, one room code, one question to the AI, one prediction each,
  reveal the leaderboard. Rehearse it — P2P demos are exactly the kind of thing that breaks
  live if you haven't run it ten times.

## Stretch goals (only if the core loop is solid early)
- Device-to-device delegated inference (QVAC supports this via `loadModel({ delegate: {...} })`
  over the same Hyperswarm topic) — genuinely impressive if you have time, but it's a second
  full feature, not a tweak.
- Watch-party sync, translation, speech-to-text.
- Persisting chat/predictions with Hypercore instead of in-memory broadcast (needed for anyone
  joining a room *after* messages were sent).

## What this scaffold deliberately skips
- Autobase/CRDT-based multi-writer history — broadcast-only is enough for a 2–6 person demo
  room and much less to debug in a weekend. Add it later if you keep building.
- Persistence across app restarts — messages live in memory only. Fine for a demo, not for
  a real app.
