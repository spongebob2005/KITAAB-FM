<div align="center">

<img src="app/icon.svg" width="96" alt="Kitaab FM cassette logo">

# Kitaab FM

**Turn any chapter into a two-host podcast in your language.<br>Ask doubts out loud. Get quizzed tomorrow, so it sticks.**

[![Live demo](https://img.shields.io/website?url=https%3A%2F%2Fkitaab-fm.sameeranshinde.me&up_message=online&down_message=offline&label=live%20demo&style=for-the-badge&color=b80f52&labelColor=10322b)](https://kitaab-fm.sameeranshinde.me)
[![Demo video](https://img.shields.io/badge/demo%20video-1%3A55-b80f52?style=for-the-badge&logo=youtube&logoColor=white&labelColor=10322b)](https://youtu.be/CCFaVU9NZBY)
[![Built with Sarvam AI](https://img.shields.io/badge/built%20with-Sarvam%20AI-ffc21a?style=for-the-badge&labelColor=10322b)](https://www.sarvam.ai)
[![Track: Read More Books](https://img.shields.io/badge/hackathon-Read%20More%20Books-1b6b34?style=for-the-badge&labelColor=10322b)](#problem)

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

[**Live demo**](https://kitaab-fm.sameeranshinde.me) · [**Finished episode**](https://kitaab-fm.sameeranshinde.me/listen/sample) · [**Demo video**](https://youtu.be/CCFaVU9NZBY)

[Sarvam integration](#sarvam-integration) · [Architecture](#architecture) · [Implementation](#implementation-notes) · [API](#http-api) · [Setup](#local-development) · [Deployment](#deployment)

<br>

<a href="https://youtu.be/CCFaVU9NZBY"><img src="docs/screenshots/player.png" width="900" alt="An episode playing in a tape deck: the cassette, the line being spoken, and piano keys including a red Ask a doubt key"></a>

</div>

Kitaab FM converts a book chapter into a two-host audio episode in one of 11 Indian languages, answers spoken questions about it during playback, and runs a spoken recall quiz on a spaced-repetition schedule. It is a Next.js 16 application on Vercel with Supabase for storage and five Sarvam AI products for document parsing, generation, speech and grading. There is no sign-up.

## Problem

Much study material in India is written in dense English, and most of what people read is forgotten within days. Text-to-speech alone solves neither problem: it reads the same sentences aloud and never checks what was understood.

Kitaab FM rewrites the chapter as a conversation in the listener's language, keeps technical terms in English, and tests recall from the next day onward.

## What it does

| Stage | Behaviour |
| --- | --- |
| Input | One PDF (up to 20 pages per episode), up to 10 page photos, an `https` link, or pasted text. For a longer PDF, the browser extracts the chosen pages and uploads only those |
| Episode | 5, 10 or 15 minutes, covering 4, 5 or 6 ideas. Three host pairs: Classroom, Chai pe charcha and Exam revision |
| Playback | Starts once the first lines are voiced, while the rest is still being generated. Each part shows the source passages it was written from |
| Doubts | Hold to speak, or type. The answer is generated from the chapter text and spoken by the first host. Doubts are saved with the episode |
| Quiz | Up to 5 due questions per session, answered by voice in any language or by typing. A missed question links back to the part of the episode that explains it |
| Schedule | Four Leitner boxes at 1, 3, 7 and 21 days. The next quiz can be added to a calendar |
| Library card | Optional. The listener picks one of eight avatars and a name, shown in the header, beside their doubts and on episodes they share. An attendance register marks each day of the last two weeks on which they made an episode, asked a doubt or answered a question |
| Sharing | Optional listen-only links that can be revoked. A link shows who it is from, and the recipient can keep the episode on their own shelf while it stays shared. Episodes can be downloaded as MP3 |

Output languages: Hinglish, Hindi, Marathi, Bengali, Tamil, Telugu, Kannada, Malayalam, Gujarati, Punjabi and Odia.

To see the full cycle in one sitting, pick a sample chapter on the home page, make a tape, ask a doubt while it plays, then use the demo clock to move ahead one day and take the quiz. The live site has a daily usage limit; the finished episode linked above always plays.

| Home | Quiz | Library |
| --- | --- | --- |
| ![Home page with the chapter form and a cassette label](docs/screenshots/home.png) | ![Quiz question in Hinglish with a hold-to-answer key](docs/screenshots/quiz.png) | ![Library with a listener's card, attendance register and recall status for each question](docs/screenshots/library.png) |

## Sarvam integration

All calls go through [`lib/sarvam/`](lib/sarvam), one file per product, using the `sarvamai` SDK with 4 retries and a 120-second timeout.

| Product | Used for | Why this product, and how it is configured |
| --- | --- | --- |
| Document AI ([`documents.ts`](lib/sarvam/documents.ts)) | PDFs and photographed pages to text | Returns blocks with layout tags and reading order, which are used to drop headers, footers, page numbers, picture descriptions and the bibliography. `digital_text` uses a PDF's embedded text when there is any; `auto_orient` handles sideways photos |
| Sarvam 105B, `sarvam-105b` ([`llm.ts`](lib/sarvam/llm.ts)) | Outline, dialogue, quiz questions, doubt answers, feedback text | Writes code-mixed Indian-language dialogue and supports strict JSON schema output. Reasoning is off because it used most of the 4,096 output tokens before the answer began |
| Bulbul, `bulbul:v3` ([`tts.ts`](lib/sarvam/tts.ts)) | Host voices, questions, spoken feedback | Six distinct speakers, one woman and one man per pair, with a pace set per host. One call per speaker turn, 24 kHz MP3 |
| Saaras, `saaras:v4` ([`stt.ts`](lib/sarvam/stt.ts)) | Spoken doubts and answers | `codemix` mode keeps English terms in English and the language is detected. Up to 50 key terms from the episode or question are passed as hints |
| Prism, `sarvam-prism` ([`prism.ts`](lib/sarvam/prism.ts)) | Quiz scoring | Returns one of `correct`, `partly` or `wrong` with a probability, so the score is a constrained decision and not a number parsed from generated prose |

## Architecture

```mermaid
flowchart TB
  subgraph make["Episode generation"]
    IN["PDF, photos,<br/>link or text"] --> DOC["Document AI or<br/>Readability"]
    DOC --> PAS["Numbered<br/>passages"]
    PAS --> OUT["105B: outline<br/>with citations"]
    OUT --> SEG["105B: dialogue<br/>per idea"]
    SEG --> TTS["Bulbul: one clip<br/>per turn"]
    OUT --> QUIZ["105B: questions<br/>and key points"]
  end
  subgraph recall["Recall"]
    ANS["Spoken answer"] --> STT["Saaras"]
    STT --> PRISM["Prism: score"]
    PRISM --> FB["105B: feedback<br/>Bulbul: speech"]
    PRISM --> SRS["Leitner<br/>schedule"]
  end
  TTS --> DB[("Supabase<br/>Postgres, Storage")]
  QUIZ --> DB
  DB --> ANS
  SRS --> DB
```

### Episode request

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser
  participant A as Route handler
  participant D as Supabase
  participant S as Sarvam
  B->>A: POST /api/episodes/generate
  A->>D: spend() checks the limit, then insert episode
  A-->>B: 201 { id }
  Note over A: Pipeline continues in after()
  A->>D: claim_episode() takes a 60 s lease
  A->>S: Outline (105B)
  A->>D: Save outline and cited passages
  par Up to 3 segments at once
    A->>S: Dialogue for one idea (105B)
    A->>D: Insert lines
    A->>S: Voice each line (Bulbul)
    A->>D: Save each clip
  and
    A->>S: Quiz questions (105B)
    A->>D: Insert quiz items
  end
  loop Every 2.5 s until ready
    B->>A: GET /api/episodes/:id
    A-->>B: Lines so far, with signed audio URLs
  end
```

### Episode states

```mermaid
stateDiagram-v2
  [*] --> outlining
  outlining --> scripting: outline saved
  scripting --> voicing: all segments written
  voicing --> ready: all clips and the quiz saved
  outlining --> failed
  scripting --> failed
  voicing --> failed
  failed --> outlining: retry, no outline yet
  failed --> scripting: retry, outline exists
```

## Implementation notes

### Grounding

[`lib/text.ts`](lib/text.ts) splits a chapter into numbered passages of about 120 words. The outline must cite passage numbers for every idea, and an outline containing an idea with no valid citation is rejected and requested again. The dialogue prompt for an idea receives only its cited passages (six at most), not the whole chapter. Those passages are stored with the outline, so the player shows the text that was used even if the chapter is edited later.

Chapters over 3,000 words are first summarised in sections of about 1,500 words. The model is told to start each summary line with its passage numbers, so the outline can still cite the original text.

### Structured output

Every JSON reply is requested with a strict JSON schema generated from a Zod type, then validated again along with rules a schema can't express, such as both hosts speaking. A rejected reply goes back to the model with the validation error, up to three attempts. Dialogue with words in another language's script, which the voice can't read, is sent back once; if it happens again the lines are kept, so a stray word can't fail the episode. If a reply was cut off by the token limit, the request restarts without the partial text, because the model otherwise tries to continue it. The system prompt also includes a minimal example of the shape, which stops strict mode from emitting whitespace until it runs out of tokens.

### Resumable pipeline

Serverless functions can be stopped mid-run, so [`lib/pipeline.ts`](lib/pipeline.ts) saves after every step and skips work that is already stored. A 60-second lease in Postgres, renewed every 20 seconds, prevents two runs from overlapping. If the lease has expired, the next status request from the player restarts the pipeline.

Segments are written in parallel and out of order. Each line's index is `segment * 1000 + position`, so sorting by index gives the correct playback order without coordination between segments.

### Grading

Prism receives the question, the expected key points and the transcript, and decides the score. 105B is given that score and the source passages, and writes the feedback, including a correction when the answer contradicts the chapter. If Prism is unavailable, 105B does both. The listener can overrule a score, which reschedules the question as a correct answer.

Rescheduling is a conditional update on the previous due date, so a duplicate request can't advance a question twice.

### Cost control

Each paid request goes through the `spend()` function in Postgres, which counts usage over the last 24 hours and inserts the new record while holding an advisory lock. Concurrent requests can't pass the limit together. Usage is stored apart from content, so deleting a chapter doesn't restore its allowance.

### Audio

[`lib/mp3.ts`](lib/mp3.ts) parses MP3 frame headers to measure each clip and removes ID3 tags and Xing/Info frames. The browser joins the clips into one MP3 for download, so production needs no `ffmpeg`.

## Data model

```mermaid
erDiagram
  chapters ||--o{ episodes : has
  chapters ||--o{ quiz_items : has
  episodes ||--o{ lines : has
  episodes ||--o{ doubts : has
  quiz_items ||--o{ attempts : has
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
    text status
    timestamptz locked_until
    uuid share_id UK
  }
  lines {
    uuid id PK
    uuid episode_id FK
    int idx
    text speaker
    text text
    text audio_url
    int duration_ms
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
    boolean overridden
  }
  doubts {
    uuid id PK
    uuid episode_id FK
    text question_text
    text answer_text
  }
```

The diagram omits some columns and three separate tables: `usage`, `listeners` (the name and avatar on a library card) and `kept` (share links a listener saved). `kept` stores the link and not the episode, so revoking a link also removes the episode from other people's shelves. The full definition, including `claim_episode()`, `spend()` and the storage buckets, is in [`supabase/schema.sql`](supabase/schema.sql).

## HTTP API

Requests are scoped to an HTTP-only cookie that identifies the browser. Errors are returned as `{ "error": "message" }` with a matching status code.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/upload` | Create a chapter from files, text, a link or a sample. Returns signed upload URLs for files |
| `POST` | `/api/upload/parse` | Send uploaded files to Document AI |
| `GET` | `/api/chapters/:id` | Chapter text and parsing progress |
| `PATCH` | `/api/chapters/:id` | Update the title and text |
| `DELETE` | `/api/chapters/:id` | Delete a chapter with its episodes, quiz and audio |
| `POST` | `/api/episodes/generate` | Create an episode and start the pipeline |
| `GET` | `/api/episodes/:id` | Status, lines, sources and signed audio URLs. Resumes a stalled pipeline |
| `POST` | `/api/episodes/:id/retry` | Resume a failed episode from the last saved step |
| `POST`, `DELETE` | `/api/episodes/:id/share` | Create or revoke a listen-only link |
| `GET` | `/api/episodes/:id/doubts` | Saved doubts and answers |
| `GET` | `/api/listen/:shareId` | Shared episode and its sender's name and avatar, without chapter text, doubts or quiz |
| `PUT`, `DELETE` | `/api/listen/:shareId/keep` | Keep a shared episode, or stop keeping it |
| `POST` | `/api/doubt` | Answer a spoken or typed doubt |
| `GET` | `/api/quiz/:chapterId` | Up to 5 due questions |
| `POST` | `/api/quiz/generate` | Write a chapter's questions if it has none |
| `POST` | `/api/quiz/answer` | Transcribe, score, explain and reschedule |
| `POST` | `/api/quiz/override` | Overrule a score |
| `GET` | `/api/reminder/:chapterId` | Calendar event for the next quiz |
| `GET` | `/api/library` | Library card, active days, chapters with episodes and recall status, and kept episodes |
| `PUT` | `/api/me` | Save the name and avatar on the library card |

## Local development

Requirements: Node 22 or later, a [Sarvam API key](https://indus.sarvam.ai) and a [Supabase](https://supabase.com) project.

```bash
git clone https://github.com/spongebob2005/KITAAB-FM.git
cd KITAAB-FM
npm install
```

Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL editor to create the tables, functions and storage buckets. Then create `.env.local`, which Git ignores:

```bash
SARVAM_API_KEY=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```

```bash
npm run sarvam:check   # makes one real call to each product; uses credits
npm run dev            # http://localhost:3000
```

### Without a Sarvam key

[`dev/fake-sarvam.mjs`](dev/fake-sarvam.mjs) imitates the Sarvam endpoints with canned replies and tones in place of voices. It requires `ffmpeg`.

```bash
npm run dev:fake       # http://localhost:8787
```

Set `SARVAM_BASE_URL=http://localhost:8787` and any non-empty `SARVAM_API_KEY`. With Docker installed, `npx supabase start` runs the database locally as well.

### Repository layout

```text
app/api/          Route handlers
app/              Pages: home, episode, quiz, library, listen
components/       Player, quiz, chapter form, hold-to-talk recorder
lib/pipeline.ts   Episode pipeline
lib/sarvam/       Sarvam clients, one file per product
lib/prompts/      Prompts with their Zod schemas and checks
lib/quiz.ts       Question generation and grading
lib/srs.ts        Leitner schedule
lib/article.ts    Link fetching and private-network checks
lib/text.ts       Cleaning, passages and speakable text
supabase/         Schema and migrations
dev/              Fake Sarvam server and key check
tests/            Vitest suites
```

## Configuration

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `SARVAM_API_KEY` | Yes | | Key from Indus key management |
| `SUPABASE_URL` | Yes | | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | | Server only. Never prefix it with `NEXT_PUBLIC_` |
| `SARVAM_MAX_TOKENS` | No | `4096` | Maximum 105B output tokens. The default is the Starter plan's limit |
| `SARVAM_TTS_CONCURRENCY` | No | `4` | Parallel Bulbul calls per server instance |
| `DAILY_LIMIT_PER_USER` | No | `10` | Episodes per browser in 24 hours |
| `DAILY_LIMIT_TOTAL` | No | `30` | Episodes across all users in 24 hours. Limits on chapters, doubts and quiz answers scale from these two values |
| `SARVAM_BASE_URL` | No | | Development only. Points the app at the fake server |

## Testing and CI

```bash
npm run lint
npm run typecheck
npm test               # requires ffmpeg
npm run build
```

The Vitest suites cover passage splitting, reply validation, scheduling, MP3 parsing, private-address checks, calendar files, listener names, the attendance register and what a shared link exposes. [`tests/recovery.test.ts`](tests/recovery.test.ts) stops the pipeline before and after every database, storage and Sarvam call it makes, then checks that the next run completes the episode without repeating saved work. [GitHub Actions](.github/workflows/ci.yml) runs all four commands on every push to `main` and every pull request, without API keys.

## Deployment

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fspongebob2005%2FKITAAB-FM&env=SARVAM_API_KEY,SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY)

1. Create a Supabase project in `ap-south-1` (Mumbai) and run [`supabase/schema.sql`](supabase/schema.sql).
2. Import the repository into Vercel and set the three required variables.
3. Deploy. [`vercel.json`](vercel.json) pins functions to `bom1`, the same city as the database.

The episode routes set `maxDuration` to 300 seconds.

Requests to `kitaab-fm.vercel.app` are redirected to the custom domain in [`next.config.ts`](next.config.ts). Change or remove that rule in a copy of the project.

## Security and privacy

- **Identity:** there are no accounts. A random UUID in an HTTP-only cookie identifies each browser, and handlers check ownership before returning private data.
- **Database:** row level security is enabled with no policies, so the public Supabase key can read nothing. Only the server holds the service role key.
- **Files:** both storage buckets are private. Audio URLs are signed and expire after 12 hours.
- **Links:** only `https` is accepted. The host is resolved once, checked against private and reserved ranges, and the connection is pinned to that address. Each redirect, up to four, is checked the same way. Downloads stop at 20 MB.
- **Prompt injection:** prompts mark chapter text, doubts and answers as content and not instructions. This lowers the risk but doesn't remove it.
- **Names:** a library card is optional. Its name and avatar are visible to anyone with a link to one of that listener's episodes, including links sent before the card was filled in.
- **Sharing:** off by default. Revoking a link closes the page at once, but clips a guest has already loaded stay playable until their signed URLs expire.

## User feedback

One person outside the project tried the live site on 28 December 2026, with the sample chapters and their own files, in more than one language. They liked the concept, the conversation between the two hosts, the interface and being able to ask doubts, and reported no problems.

| Suggestion | Status |
| --- | --- |
| Let listeners pick an avatar | Added the same day as the library card |
| Keep track of activity | Added the same day as the attendance register |
| Share with others | Listen-only links already existed. The sender's name and avatar, and keeping a shared episode, were added the same day |
| Generate audiobooks | Not built. An episode covers one chapter, or up to 20 pages of a PDF |

This is one person's opinion, not a usability study. The quiz wasn't mentioned, so there is no outside feedback on it yet.

## Known limitations

- Full episodes have been generated and checked in Hinglish, Marathi, Tamil, Kannada and Bengali. Hindi, Telugu, Malayalam, Gujarati, Punjabi and Odia use the same pipeline but haven't had that check, and all of these except Hindi also lack example lines for tone in the prompt. No fluent speaker has reviewed the Tamil, Kannada or Bengali episodes yet.
- The library is tied to one browser. Clearing cookies loses access to it.
- Citations are validated, but the wording of the generated dialogue isn't automatically checked against the passages. One Tamil test episode stated a database dependency incorrectly. The player shows the sources so a listener can check.
- An interrupted episode resumes only when its page is opened again.
- The speech concurrency limit applies per server instance, so heavy traffic can still reach Sarvam's rate limit. The SDK retries those calls.

## License

[MIT](LICENSE), for the code in this repository. Upload only material you have the right to use, and share an episode only if you may share the chapter behind it. The sample chapters were written for this project; "The blue jackal" retells a public-domain Panchatantra story.

Built for the Sarvam Year-End Hackathon, track 01: Read More Books.
