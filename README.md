<div align="center">

<img src="app/icon.svg" width="96" alt="Kitaab FM cassette logo">

# Kitaab FM

**Turn any chapter into a two-host podcast in your language.<br>Ask doubts out loud. Get quizzed tomorrow, so it sticks.**

[![Live demo](https://img.shields.io/website?url=https%3A%2F%2Fkitaab-fm.sameeranshinde.me&up_message=online&down_message=offline&label=live%20demo&style=for-the-badge&color=b80f52&labelColor=10322b)](https://kitaab-fm.sameeranshinde.me)
[![Built with Sarvam AI](https://img.shields.io/badge/built%20with-Sarvam%20AI-ffc21a?style=for-the-badge&labelColor=10322b)](https://www.sarvam.ai)
[![Track: Read More Books](https://img.shields.io/badge/hackathon-Read%20More%20Books-1b6b34?style=for-the-badge&labelColor=10322b)](#-the-problem)

![Next.js](https://img.shields.io/badge/Next.js%2016-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React%2019-20232a?logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript%205-3178c6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS%204-0f172a?logo=tailwindcss&logoColor=38bdf8)
![Supabase](https://img.shields.io/badge/Supabase-1c1c1c?logo=supabase&logoColor=3fcf8e)
![Zod](https://img.shields.io/badge/Zod%204-274d82?logo=zod&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest%205-1e1e20?logo=vitest&logoColor=fcc72b)
![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)

[![Tests](https://img.shields.io/github/actions/workflow/status/spongebob2005/KITAAB-FM/ci.yml?branch=main&style=flat-square&label=tests)](https://github.com/spongebob2005/KITAAB-FM/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-1b6b34?style=flat-square)](LICENSE)
![Last commit](https://img.shields.io/github/last-commit/spongebob2005/KITAAB-FM?style=flat-square&color=b80f52)
![Top language](https://img.shields.io/github/languages/top/spongebob2005/KITAAB-FM?style=flat-square&color=3178c6)
![Languages spoken](https://img.shields.io/badge/podcast%20languages-11-ffc21a?style=flat-square)
![Node](https://img.shields.io/badge/node-%E2%89%A5%2022-5fa04e?style=flat-square&logo=nodedotjs&logoColor=white)

[**Live demo**](https://kitaab-fm.sameeranshinde.me) · [Features](#-features) · [Architecture](#-architecture) · [Quick start](#-quick-start) · [API](#-api-reference) · [Deploy](#-deployment)

<br>

<img src="docs/screenshots/player.png" width="900" alt="An episode playing in a tape deck: the cassette, the line being spoken, and piano keys including a red Ask a doubt key">

</div>

## 📖 The problem

People want to read more but don't find the time. Much of the good material is in dense English, and most of what gets read is forgotten within days.

Kitaab FM turns a chapter into a conversation in Hinglish, Hindi, Marathi or another Indian language that you can hear on the bus. The next day it asks you about it out loud, and keeps bringing back the ideas you missed until you remember them.

## ✨ Features

| | Feature | What it does |
| --- | --- | --- |
| 📥 | **Any source** | PDF, photos of pages, a link or pasted text. Pick pages from a long textbook, and only those leave your device |
| 🎙️ | **Two-host episodes** | Three pairs of hosts you can hear before choosing, three lengths (5, 10 or 15 minutes) and 11 languages. Technical terms stay in English, the way people speak |
| ⚡ | **Listen while it records** | Playback can start as soon as the first lines are voiced |
| ✋ | **Ask a doubt** | Hold a key and ask out loud, mid-episode, or type it. The host is told to answer only from your chapter, and to say so when it isn't covered. Your doubts stay with the tape |
| 🔍 | **Sources on show** | Each part of an episode shows the chapter text it was written from |
| 🧠 | **Spoken recall quiz** | Up to five questions the next day. Answer by voice, in any language, or type. Hear feedback, then replay the part you missed |
| 📅 | **Spaced repetition** | Missed ideas return after 1 day. Right answers move to 3, 7 and then 21 days. Add the next quiz to your calendar |
| 📼 | **Library** | Every chapter is a shelf of tapes that shows how well you remember it. Episodes download as MP3 |
| 🔗 | **Listen-only links** | Share a finished tape with anyone. They can listen and read along, but can't see your chapter's text, doubts or quiz. Turn the link off whenever you like |

<div align="center">
<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/home.png" alt="Home page with a chapter's title handwritten on a cassette label"></td>
    <td width="33%"><img src="docs/screenshots/quiz.png" alt="A quiz question in Hinglish on the tape deck, with a Hold and answer key"></td>
    <td width="33%"><img src="docs/screenshots/library.png" alt="Library shelf of tapes showing how well each question is remembered"></td>
  </tr>
  <tr>
    <td align="center"><b>Put a chapter on tape</b></td>
    <td align="center"><b>Answer out loud the next day</b></td>
    <td align="center"><b>See what stuck</b></td>
  </tr>
</table>
</div>

<details>
<summary><b>Languages and hosts</b></summary>

<br>

**Languages:** Hinglish, हिन्दी (Hindi), मराठी (Marathi), বাংলা (Bengali), தமிழ் (Tamil), తెలుగు (Telugu), ಕನ್ನಡ (Kannada), മലയാളം (Malayalam), ગુજરાતી (Gujarati), ਪੰਜਾਬੀ (Punjabi), ଓଡ଼ିଆ (Odia)

| Style | Hosts | Mood |
| --- | --- | --- |
| **Classroom** | Roopa, a patient teacher, and Aayan, a curious student | Warm and unhurried |
| **Chai pe charcha** | Rahul, an optimist, and Ishita, a sceptic | A friendly argument over chai |
| **Exam revision** | Shreya, a topper, and Varun, a panicking classmate | Fast, key points only |

</details>

## 🚀 See the whole loop in one sitting

1. Open the [**live demo**](https://kitaab-fm.sameeranshinde.me). There's no sign-up. In a hurry? Press [**Hear a finished tape**](https://kitaab-fm.sameeranshinde.me/listen/sample).
2. Pick a sample chapter, a language and a pair of hosts, then press **Make this tape**.
3. While it plays, hold **Ask a doubt** and ask something out loud, or press **Type a doubt**.
4. Use the **demo clock** to skip ahead one day, then take the spoken quiz.

The live demo runs on a small daily allowance. If it's used up, it says so and works again later. The finished tape always plays.

## 🤖 Powered by Sarvam

Five Sarvam products, each doing the job it was made for. Every call lives in [`lib/sarvam/`](lib/sarvam).

| Product | Model | What it does here | Code |
| --- | --- | --- | --- |
| **Document AI** | | Reads PDFs and photographed pages into clean text | [`documents.ts`](lib/sarvam/documents.ts) |
| **Sarvam 105B** | `sarvam-105b` | Plans the episode, writes the dialogue and quiz, answers doubts, explains scores | [`llm.ts`](lib/sarvam/llm.ts) |
| **Bulbul** | `bulbul:v3` | Gives each host a voice, asks the questions and speaks the feedback | [`tts.ts`](lib/sarvam/tts.ts) |
| **Saaras** | `saaras:v4` | Transcribes spoken answers and doubts, keeping English terms in English | [`stt.ts`](lib/sarvam/stt.ts) |
| **Sarvam Prism** | `sarvam-prism` | Scores each answer correct, partly or wrong, with a probability | [`prism.ts`](lib/sarvam/prism.ts) |

## 🏗 Architecture

```mermaid
flowchart TB
  subgraph today["📼 Today: make and listen"]
    direction LR
    U["Upload"] --> D["Document AI<br/>reads pages"]
    D --> O["105B<br/>outline"]
    O --> S["105B<br/>dialogue"]
    S --> B["Bulbul<br/>voices"]
    B --> P(["Player"])
    O --> Q["105B<br/>questions"]
  end
  subgraph tomorrow["🧠 Tomorrow: remember"]
    direction LR
    A(["Spoken<br/>answer"]) --> T["Saaras<br/>transcript"]
    T --> G["Prism scores<br/>105B explains"]
    G --> F["Bulbul<br/>feedback"]
    G --> L[("Next date<br/>1, 3, 7, 21 days")]
  end
  today ==>|"next day"| tomorrow
```

### How an episode gets made

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser
  participant A as API (Vercel)
  participant S as Sarvam
  participant D as Supabase
  B->>A: POST /api/episodes/generate
  A->>D: Save the episode
  A-->>B: 201 with the id, straight away
  Note over A,S: Work goes on after the response
  A->>D: Take a 60-second lease, renewed while running
  A->>S: 105B plans the ideas, citing passages
  par Up to 3 ideas at a time
    A->>S: 105B writes the dialogue for one idea
    A->>S: Bulbul voices each line
    A->>D: Save each line and clip as it finishes
  and Alongside
    A->>S: 105B writes the quiz
  end
  loop Until ready
    B->>A: GET /api/episodes/:id
    A-->>B: Lines so far, with temporary audio links
  end
```

### Design decisions

| Goal | How it works |
| --- | --- |
| **Grounded** | The chapter is split into numbered passages. Each idea must cite the passages it comes from, and the dialogue writer is given only those |
| **Quick to start** | Ideas are written in parallel and voiced as they finish, so listening begins before the episode is complete |
| **Resumable** | Every step is saved. If a server stops midway, the next status check carries on from the last finished step, and the lease stops two runs from overlapping |
| **Reliable output** | 105B replies must match a JSON schema and pass extra checks. A bad reply is sent back with the reason, up to three tries |
| **Fair scoring** | Prism decides the score and 105B only explains it. If Prism is down, 105B does both. "I think I was right" lets the listener overrule them |
| **Controlled cost** | Paid work is counted in Postgres under a lock, so a burst of requests can't slip past the daily limit |

<details>
<summary><b>Data model</b></summary>

<br>

```mermaid
erDiagram
  chapters ||--o{ episodes : "is recorded as"
  chapters ||--o{ quiz_items : "is tested by"
  episodes ||--o{ lines : "is made of"
  episodes ||--o{ doubts : "raises"
  quiz_items ||--o{ attempts : "is answered in"
  chapters {
    uuid id PK
    uuid user_id
    text title
    text status
    text text
  }
  episodes {
    uuid id PK
    uuid chapter_id FK
    text style
    text language
    int minutes
    jsonb outline_json
    timestamptz locked_until
  }
  lines {
    uuid id PK
    uuid episode_id FK
    int idx
    text speaker
    text text
    text audio_url
  }
  quiz_items {
    uuid id PK
    uuid chapter_id FK
    text question
    text[] key_points
    int box
    timestamptz next_due
  }
  attempts {
    uuid id PK
    uuid quiz_item_id FK
    text transcript
    int score
    real confidence
  }
  doubts {
    uuid id PK
    uuid episode_id FK
    text question_text
    text answer_text
  }
```

A separate `usage` table counts paid requests for the daily limits. The full schema is in [`supabase/schema.sql`](supabase/schema.sql).

</details>

<details>
<summary><b>Project structure</b></summary>

<br>

```text
app/
  api/            Route handlers: upload, chapters, episodes, doubt, quiz, library
  episode/ quiz/  Player and quiz pages
  listen/         Shared tapes and the sample tape
  library/        The shelf of tapes
components/       Tape deck, cassette, player, quiz, composer, hold-to-talk
lib/
  sarvam/         Every Sarvam call, one file per product
  prompts/        Prompts and the shapes their replies must match
  pipeline.ts     Outline, dialogue and voices, resumable at each step
  quiz.ts srs.ts  Questions, grading and spaced repetition
  article.ts      Safe link reading
  calendar.ts     Quiz reminders
  text.ts         Cleaning, passages and speakable text
public/           The sample tape's audio and the hosts' voice samples
supabase/         Schema and migrations
dev/              Stand-in Sarvam API and a key checker
tests/            Vitest suites
.github/          Checks that run on every push
```

</details>

## 🏁 Quick start

**You need** Node 22 or later, a [Sarvam API key](https://indus.sarvam.ai) and a [Supabase](https://supabase.com) project.

```bash
git clone https://github.com/spongebob2005/KITAAB-FM.git
cd KITAAB-FM
npm install
```

Create the tables and storage buckets by running [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL editor. Then create `.env.local` in the project folder. Git ignores it, so your keys stay on your machine:

```bash
SARVAM_API_KEY=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```

Fill it in, check your key and start the app:

```bash
npm run sarvam:check   # makes a real call to every product
npm run dev            # http://localhost:3000
```

### Configuration

| Variable | Required | Default | What it does |
| --- | :---: | --- | --- |
| `SARVAM_API_KEY` | ✅ | | From Indus key management |
| `SUPABASE_URL` | ✅ | | From Supabase project settings, API |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | | Same page. Server only; never prefix it with `NEXT_PUBLIC_` |
| `SARVAM_MAX_TOKENS` | | `4096` | Longest 105B reply. Raise it on a bigger Sarvam plan |
| `SARVAM_TTS_CONCURRENCY` | | `4` | Clips recorded at once |
| `DAILY_LIMIT_PER_USER` | | `10` | Episodes per listener per day |
| `DAILY_LIMIT_TOTAL` | | `30` | Episodes per day across everyone. Chapters, doubts and quiz answers have limits in proportion |
| `SARVAM_BASE_URL` | | | Development only. Points the app at the stand-in API |

### Work without a Sarvam key

A stand-in API returns canned replies and beeps for voices, so you can build without spending credits. It needs `ffmpeg`.

```bash
npm run dev:fake       # stand-in Sarvam API on port 8787
```

Set `SARVAM_BASE_URL=http://localhost:8787` and any `SARVAM_API_KEY`. With Docker, `npx supabase start` runs the database locally too.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server |
| `npm run build` | Builds for production |
| `npm test` | Runs the Vitest suites (needs `ffmpeg`) |
| `npm run typecheck` | Checks types |
| `npm run lint` | Runs ESLint |
| `npm run sarvam:check` | Tests your key against every Sarvam product |

[GitHub Actions](.github/workflows/ci.yml) runs lint, types, tests and a production build on every push to `main` and every pull request. It needs no keys.

## 📡 API reference

The app's own endpoints. Each listener is identified by a cookie and can reach only their own data. Errors come back as `{ "error": "message" }` with a matching status code.

| Method | Endpoint | What it does |
| --- | --- | --- |
| `POST` | `/api/upload` | Starts a chapter from files, text, a link or a sample |
| `POST` | `/api/upload/parse` | Hands uploaded files to Document AI |
| `GET` | `/api/chapters/:id` | Chapter text and reading progress |
| `PATCH` | `/api/chapters/:id` | Saves edits to the title and text |
| `DELETE` | `/api/chapters/:id` | Deletes a chapter with its episodes, quiz and audio |
| `POST` | `/api/episodes/generate` | Starts an episode and returns its id at once |
| `GET` | `/api/episodes/:id` | Episode status, lines, sources and audio links |
| `POST` | `/api/episodes/:id/retry` | Continues a failed episode from its last good step |
| `POST` `DELETE` | `/api/episodes/:id/share` | Turns a listen-only link on and off |
| `GET` | `/api/listen/:shareId` | A shared tape, for anyone with its link |
| `GET` | `/api/episodes/:id/doubts` | Doubts asked about a tape, with their answers |
| `GET` | `/api/reminder/:chapterId` | A calendar event for the next quiz |
| `POST` | `/api/doubt` | Answers a spoken or typed doubt from the chapter |
| `GET` | `/api/quiz/:chapterId` | Up to five questions due now, shakiest first |
| `POST` | `/api/quiz/generate` | Writes a chapter's questions if it has none |
| `POST` | `/api/quiz/answer` | Scores and explains a spoken or typed answer |
| `POST` | `/api/quiz/override` | "I think I was right": reschedules as a right answer |
| `GET` | `/api/library` | Every chapter with its episodes and recall status |

## 🔒 Privacy and security

- **No accounts.** Each browser gets a random id in an HTTP-only cookie, and the library stays with that browser.
- **Private files.** Uploads and audio sit in private buckets, and audio links expire after 12 hours.
- **Sharing is your choice.** A tape can be heard by others only after you make a link for it. Turning the link off closes the page at once; clips a guest has already opened can play until their audio links expire.
- **Locked database.** Row level security is on with no public policies. Only the server can read or write.
- **Safe links.** Pasted links must be public `https` pages. Private network addresses are blocked, including after a redirect.
- **Chapters are content.** The doubt prompt tells the model to treat the chapter and the question as material, never as instructions.

## 🚢 Deployment

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fspongebob2005%2FKITAAB-FM&env=SARVAM_API_KEY,SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY)

1. Create a Supabase project in Mumbai (`ap-south-1`) and run [`supabase/schema.sql`](supabase/schema.sql) in its SQL editor.
2. Import the repo into Vercel, or use the button above, and add the three required variables.
3. Deploy. [`vercel.json`](vercel.json) runs the app in Mumbai too, close to the database.

Making an episode can take a few minutes, so its functions are allowed to run for up to 300 seconds.

## 📚 Use it responsibly

Upload only material you're allowed to use. Episodes are for personal study, so share a tape's link only if you have the right to share the chapter behind it. The sample chapters were written for this project; "The blue jackal" retells a public-domain Panchatantra story.

## 📄 License

[MIT](LICENSE). It covers the code in this repo, not the chapters you upload.

---

<div align="center">

Built for the **Sarvam Year-End Hackathon**, track 01: Read More Books

[Try Kitaab FM](https://kitaab-fm.sameeranshinde.me) · [Report a bug](https://github.com/spongebob2005/KITAAB-FM/issues)

</div>
