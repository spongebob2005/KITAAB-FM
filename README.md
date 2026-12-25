# Kitaab FM

**Upload a chapter. Two hosts talk it through in your language. Tomorrow, a two-minute voice quiz makes sure it stuck.**

Built for the Sarvam Year-End Hackathon, track 01: Read More Books.

![An episode playing in a tape deck: the cassette, the line being spoken, and piano keys including a red Ask a doubt key](docs/screenshots/player.png)

## The problem

People want to read more but don't find the time, much of the good material is in dense English, and most of what gets read is forgotten within days. Kitaab FM turns a chapter into a Hinglish, Hindi, Marathi or other Indian-language conversation you can hear on the bus, then brings back the ideas you missed until you remember them.

## How it works

1. **Upload** a PDF, photos of pages, a link or pasted text. From a long textbook, choose the pages you need; only those leave your device.
2. **Listen** to two hosts discuss it. Technical terms stay in English, the way people speak. Each episode is a cassette, and its track list shows the key ideas; tap one to jump to it. Every part shows the source text it came from.
3. **Ask a doubt** out loud, mid-episode. A host answers using only your chapter.
4. **Remember.** The next day a host asks up to five questions. Answer by voice, in any language. Missed ideas return after 1 day; right answers move to 3, 7 and then 21 days.

For demos, the **demo clock** skips ahead by days, so the whole recall loop can be seen in one sitting.

| Put a chapter on tape | Answer out loud the next day | See what stuck |
| --- | --- | --- |
| ![Home page with a chapter's title handwritten on a cassette label](docs/screenshots/home.png) | ![A quiz question in Hinglish on the tape deck, with a Hold and answer key](docs/screenshots/quiz.png) | ![Library shelf of tapes showing how well each question is remembered](docs/screenshots/library.png) |

## Sarvam products used

Every call lives in [`lib/sarvam/`](lib/sarvam).

| Product | What it does here | Code |
| --- | --- | --- |
| Document AI | Reads PDFs and photographed pages into clean text | [`documents.ts`](lib/sarvam/documents.ts) |
| Sarvam 105B | Plans the episode, writes the dialogue and quiz, answers doubts, explains scores | [`llm.ts`](lib/sarvam/llm.ts) |
| Bulbul v3 | Gives each host a voice; asks questions and speaks feedback | [`tts.ts`](lib/sarvam/tts.ts) |
| Saaras v4 | Transcribes spoken answers and doubts | [`stt.ts`](lib/sarvam/stt.ts) |
| Sarvam Prism | Scores each answer correct, partly or wrong, with a probability | [`prism.ts`](lib/sarvam/prism.ts) |

## Architecture

```mermaid
flowchart LR
  subgraph Today
    U[Upload] --> D[Document AI] --> O[105B: outline] --> S[105B: dialogue, one idea at a time] --> B[Bulbul: a clip per line] --> P[Player]
    O --> Q[105B: quiz questions]
  end
  subgraph Tomorrow
    Q --> A[Spoken answer] --> T[Saaras] --> G[Prism scores, 105B explains] --> F[Bulbul: feedback]
    G --> L[Leitner boxes: 1, 3, 7, 21 days] --> A
  end
```

- **Grounded.** The chapter is split into numbered passages. Each key idea must cite the passages it comes from, and only those are given to the dialogue writer.
- **Quick to start.** Ideas are written in parallel and voiced as they finish, so listening can start before the episode is complete.
- **Resumable.** Every step is saved. If a server stops midway, the next status check continues from the last finished step, and a short lease stops two runs from overlapping.
- **Private.** Each browser gets a random id in an HTTP-only cookie. Files and audio are in private buckets behind temporary links, and there is no public sharing. The library stays with that browser.

Stack: Next.js (App Router), TypeScript, Tailwind CSS, Supabase Postgres and Storage, Vercel.

## Run it

You need Node 22 or later.

Create a file called `.env.local` in the project folder. Git ignores it, so your keys stay on your machine:

```bash
SARVAM_API_KEY=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```

Fill it in from the table below, then:

```bash
npm install
npm run sarvam:check         # tests your key against every product
npm run dev
```

| Variable | Where it comes from |
| --- | --- |
| `SARVAM_API_KEY` | Indus key management |
| `SUPABASE_URL` | Supabase project settings, API |
| `SUPABASE_SERVICE_ROLE_KEY` | Same page. Server only; never prefix it with `NEXT_PUBLIC_` |

Create the tables and storage buckets by running [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL editor.

Optional settings, also in `.env.local`:

| Variable | Default | What it does |
| --- | --- | --- |
| `SARVAM_MAX_TOKENS` | 4096 | Longest 105B reply. Raise it on a bigger Sarvam plan |
| `SARVAM_TTS_CONCURRENCY` | 4 | Clips recorded at once |
| `DAILY_LIMIT_PER_USER` | 10 | Episodes per listener per day |
| `DAILY_LIMIT_TOTAL` | 30 | Episodes per day across everyone. Chapters, doubts and quiz answers have limits in proportion |

### Without a Sarvam key

`npm run dev:fake` starts a stand-in for the Sarvam API with canned replies and beeps for voices (it needs `ffmpeg`). Set `SARVAM_BASE_URL=http://localhost:8787` and any `SARVAM_API_KEY`. With Docker, `npx supabase start` runs the database locally too.

### Checks

```bash
npm test && npm run typecheck && npm run lint
```

## Deploy it

1. Create a Supabase project in Mumbai (`ap-south-1`) and run [`supabase/schema.sql`](supabase/schema.sql) in its SQL editor.
2. Import the repo into Vercel and add the three variables above. [`vercel.json`](vercel.json) runs the app in Mumbai too, close to the database.
3. Making an episode can take a few minutes, so functions run for up to 300 seconds.

## Use it responsibly

Upload material you're allowed to use. Episodes are for personal study and can't be shared publicly from the app. The sample chapters were written for this project; "The blue jackal" retells a public-domain Panchatantra story.
