import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { z } from "zod";
import type { Chapter, Episode, Line, QuizItem } from "@/lib/db";

/**
 * What happens when the server dies while it's making an episode.
 *
 * The database, file storage and Sarvam are replaced by one in-memory world that outlives
 * any server. Each server gets its own copy of the app's modules, as a fresh process would,
 * and a dead one never hears back from anything it was waiting for.
 */

const EPISODE = "00000000-0000-4000-8000-000000000001";
const CHAPTER = "00000000-0000-4000-8000-000000000002";
const USER = "00000000-0000-4000-8000-000000000003";
const IDEAS = 4;
const LINES = 4;
const LEASE = 60_000;
/** One silent MP3 frame: 32 kbps at 24 kHz. */
const CLIP = Buffer.concat([Buffer.from([0xff, 0xf3, 0x44, 0xc0]), Buffer.alloc(92)]).toString("base64");

type Row = Record<string, unknown>;
type World = {
  tables: { episodes: Partial<Episode>[]; chapters: Partial<Chapter>[]; lines: Line[]; quiz_items: QuizItem[] };
  files: Set<string>;
};
/** The server dies at its nth outside call: just before it's sent, or just after it took effect. */
type Crash = { at: number; when: "before" | "after" };
type Options = { crash?: Crash; failOn?: string; slow?: boolean };

const newWorld = (): World => ({
  tables: {
    episodes: [
      { id: EPISODE, chapter_id: CHAPTER, style: "classroom", language: "hinglish", minutes: 5, status: "outlining", outline_json: null, error: null, locked_until: null },
    ],
    chapters: [{ id: CHAPTER, user_id: USER, title: "Keys", text: "A key identifies one row. ".repeat(80) }],
    lines: [],
    quiz_items: [],
  },
  files: new Set(),
});

const never = new Promise<never>(() => {});

class Server {
  calls = 0;
  /** Requests that cost Sarvam credits, by kind. */
  paid: Record<string, number> = { outline: 0, segment: 0, quiz: 0, speak: 0 };
  background: Promise<unknown>[] = [];
  private alive = true;
  private crash!: () => void;
  readonly crashed = new Promise<void>((resolve) => (this.crash = resolve));

  constructor(
    readonly world: World,
    readonly options: Options = {},
  ) {}

  /** Every call that leaves the server goes through here. */
  async call<T>(effect: () => T): Promise<T> {
    if (!this.alive) return never;
    const planned = ++this.calls === this.options.crash?.at ? this.options.crash.when : null;
    if (planned === "before") return this.die();
    const result = effect();
    if (planned === "after") return this.die();
    await Promise.resolve();
    return this.alive ? result : never;
  }

  private die(): Promise<never> {
    this.alive = false;
    this.crash();
    return never;
  }

  /** Loads the app as a new process would, wired to this world. */
  async load<T>(load: () => Promise<T>): Promise<T> {
    vi.resetModules();
    vi.doMock("@supabase/supabase-js", () => ({ createClient: () => database(this) }));
    vi.doMock("@/lib/sarvam/llm", () => ({ UnusableReply: class extends Error {}, chatJson: writer(this) }));
    vi.doMock("@/lib/sarvam/client", () => ({
      sarvam: () => ({
        textToSpeech: {
          convert: async ({ text }: { text: string }) => {
            if (this.options.slow) return never;
            const broken = !!this.options.failOn && text.includes(this.options.failOn);
            // A failure comes back well before the clips being made beside it.
            if (this.options.failOn && !broken) for (let i = 0; i < 200; i++) await Promise.resolve();
            return this.call(() => {
              this.paid.speak++;
              if (broken) throw new Error("Bulbul is down");
              return { audios: [CLIP] };
            });
          },
        },
      }),
    }));
    vi.doMock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: USER }) }) }));
    vi.doMock("next/server", () => ({ after: (task: () => Promise<unknown>) => void this.background.push(task()) }));
    vi.doMock("@/lib/episode-view", () => ({ viewOf: async () => ({}) }));
    return load();
  }

  /** Works on the episode until it's finished or the server dies. */
  async run() {
    const { runEpisode } = await this.load(() => import("@/lib/pipeline"));
    await Promise.race([runEpisode(EPISODE), this.crashed]);
  }
}

/** Stands in for sarvam-105b, and holds its replies to the same checks as the real one. */
const writer =
  (server: Server) =>
  <T>(name: string, schema: z.ZodType<T>, prompt: { user: string }, { check }: { check: (reply: T) => string | null }) =>
    server.call(() => {
      server.paid[name]++;
      const idea = Number(prompt.user.match(/Idea (\d+) of/)?.[1]);
      const reply = schema.parse(
        {
          outline: {
            title: "Keys",
            ideas: Array.from({ length: IDEAS }, (_, i) => ({ title: `Idea ${i + 1}`, summary: "s", example: "e", passages: [0] })),
            recap: ["one", "two", "three"],
          },
          segment: { lines: Array.from({ length: LINES }, (_, i) => ({ speaker: i % 2 ? "B" : "A", text: `Idea ${idea}, line ${i + 1}.` })) },
          quiz: { questions: Array.from({ length: 6 }, (_, i) => ({ idea: i % IDEAS, kind: "explain", question: `Why ${i + 1}?`, key_points: ["a", "b"] })) },
        }[name],
      );
      expect(check(reply)).toBeNull();
      return reply;
    });

/** The few Supabase calls the pipeline makes. Like Postgres, each one applies fully or not at all. */
function database(server: Server) {
  const { tables, files } = server.world;
  const ok = (data: unknown) => ({ data, error: null });
  const fail = (message: string) => ({ data: null, error: { message } });

  const from = (table: keyof World["tables"]) => {
    const all = tables[table] as Row[];
    const filters: [string, unknown][] = [];
    let change: ((found: Row[]) => Row[] | string) | undefined;
    let one: "single" | "maybeSingle" | undefined;
    let sort: string | undefined;

    const unique = (row: Row) =>
      table === "lines"
        ? all.find((r) => r.episode_id === row.episode_id && r.idx === row.idx)
        : all.find((r) => r.chapter_id === row.chapter_id && r.idx === row.idx);
    const add = (rows: Row[]) => {
      const added = rows.map((row, i) => ({ id: `${table}-${all.length + i}`, audio_url: null, ...row }));
      all.push(...added);
      return added;
    };
    const execute = () => {
      const found = all.filter((row) => filters.every(([column, value]) => row[column] === value));
      const result = change ? change(found) : found;
      if (typeof result === "string") return fail(result);
      const copy = structuredClone(result);
      if (sort) copy.sort((a, b) => Number(a[sort!]) - Number(b[sort!]));
      if (!one) return ok(copy);
      return copy.length || one === "maybeSingle" ? ok(copy[0] ?? null) : fail("no rows");
    };
    const query = {
      select: () => query,
      limit: () => query,
      eq: (column: string, value: unknown) => (filters.push([column, value]), query),
      order: (column: string) => ((sort = column), query),
      single: () => ((one = "single"), query),
      maybeSingle: () => ((one = "maybeSingle"), query),
      update: (values: Row) => ((change = (found) => found.map((row) => Object.assign(row, structuredClone(values)))), query),
      insert: (rows: Row[]) => ((change = () => (rows.some(unique) ? "duplicate key" : add(rows))), query),
      upsert: (rows: Row[]) => ((change = () => add(rows.filter((row) => !unique(row)))), query),
      then: (done?: (value: unknown) => unknown, failed?: (error: unknown) => unknown) => server.call(execute).then(done, failed),
    };
    return query;
  };

  return {
    from,
    // The same rule as claim_episode() in supabase/schema.sql.
    rpc: (_name: "claim_episode", { p_id, p_seconds }: { p_id: string; p_seconds: number }) =>
      server.call(() => {
        const episode = tables.episodes.find((e) => e.id === p_id)!;
        const free = !episode.locked_until || new Date(episode.locked_until).getTime() < Date.now();
        if (!free || episode.status === "ready" || episode.status === "failed") return ok(false);
        episode.locked_until = new Date(Date.now() + p_seconds * 1000).toISOString();
        return ok(true);
      }),
    storage: {
      from: () => ({
        upload: (path: string) => server.call(() => ok(files.add(path) && { path })),
        remove: (paths: string[]) => server.call(() => ok(paths.map((path) => files.delete(path)))),
      }),
    },
  };
}

/** What still has to be bought, judging only by what was saved. */
function unsaved({ tables: { episodes, lines, quiz_items } }: World) {
  const segment = IDEAS - new Set(lines.map((l) => Math.floor(l.idx / 1000))).size;
  return {
    outline: episodes[0].outline_json ? 0 : 1,
    segment,
    quiz: quiz_items.length ? 0 : 1,
    speak: lines.filter((l) => !l.audio_url).length + segment * LINES,
  };
}

function expectFinished({ tables: { episodes, lines, quiz_items }, files }: World) {
  expect(episodes[0]).toMatchObject({ status: "ready", error: null, locked_until: null });
  const script = [...lines].sort((a, b) => a.idx - b.idx);
  expect(script.map((l) => l.idx)).toEqual(Array.from({ length: IDEAS * LINES }, (_, i) => Math.floor(i / LINES) * 1000 + (i % LINES)));
  expect(script.map((l) => l.text)).toEqual(script.map((l) => `Idea ${Math.floor(l.idx / 1000) + 1}, line ${(l.idx % 1000) + 1}.`));
  expect(script.every((l) => l.audio_url && files.has(l.audio_url))).toBe(true);
  expect(quiz_items.map((q) => q.idx)).toEqual([0, 1, 2, 3, 4, 5]);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"], now: new Date("2026-12-28T10:00:00Z") });
  vi.stubEnv("SUPABASE_URL", "http://database.test");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("a server that dies while making an episode", () => {
  it("leaves work that the next server finishes, wherever it died", async () => {
    const clean = new Server(newWorld());
    await clean.run();
    expectFinished(clean.world);
    expect(clean.paid).toEqual({ outline: 1, segment: IDEAS, quiz: 1, speak: IDEAS * LINES });
    expect(clean.calls).toBeGreaterThan(50);

    for (let at = 1; at <= clean.calls; at++)
      for (const when of ["before", "after"] as const) {
        const world = newWorld();
        await new Server(world, { crash: { at, when } }).run();
        const missing = unsaved(world);
        vi.advanceTimersByTime(LEASE + 1);

        const next = new Server(world);
        await next.run();
        try {
          expectFinished(world);
          expect(next.paid).toEqual(missing); // nothing already saved is paid for twice
        } catch (error) {
          throw new Error(`after a crash ${when} call ${at}`, { cause: error });
        }
      }
  }, 30_000);

  it("gets there even if every server dies after a few calls", async () => {
    const world = newWorld();
    let servers = 0;
    while (world.tables.episodes[0].status !== "ready" && servers < 100) {
      servers++;
      await new Server(world, { crash: { at: 30, when: "after" } }).run();
      vi.advanceTimersByTime(LEASE + 1);
    }
    expect(servers).toBeGreaterThan(1);
    expectFinished(world);
  });
});

describe("the lease", () => {
  it("makes a second server wait until a dead one's lease runs out", async () => {
    const world = newWorld();
    await new Server(world, { crash: { at: 20, when: "before" } }).run();

    vi.advanceTimersByTime(LEASE - 1000);
    const early = new Server(world);
    await early.run();
    expect(early.calls).toBe(1); // asked for the lease and was refused

    vi.advanceTimersByTime(1001);
    await new Server(world).run();
    expectFinished(world);
  });

  it("is renewed for as long as a slow server is still working", async () => {
    const world = newWorld();
    void new Server(world, { slow: true }).run();
    await vi.waitUntil(() => world.tables.lines.length === IDEAS * LINES);

    for (let minute = 0; minute < 5; minute++) {
      await vi.advanceTimersByTimeAsync(LEASE);
      const second = new Server(world);
      await second.run();
      expect(second.calls).toBe(1);
    }
  });
});

describe("the player's status request", () => {
  const poll = async (server: Server) => {
    const { GET } = await server.load(() => import("@/app/api/episodes/[id]/route"));
    const response = await GET(new Request("http://app.test"), { params: Promise.resolve({ id: EPISODE }) });
    expect(response.status).toBe(200);
    await Promise.all(server.background);
    return server.background.length;
  };

  it("restarts an episode only once its server is gone", async () => {
    const world = newWorld();
    await new Server(world, { crash: { at: 20, when: "after" } }).run();
    expect(await poll(new Server(world))).toBe(0);

    vi.advanceTimersByTime(LEASE + 1);
    expect(await poll(new Server(world))).toBe(1);
    expectFinished(world);
    expect(await poll(new Server(world))).toBe(0);
  });
});

describe("a step that fails", () => {
  it("keeps the finished clips, and Try again makes only the missing one", async () => {
    const world = newWorld();
    await new Server(world, { failOn: "Idea 4, line 1" }).run();
    expect(world.tables.episodes[0]).toMatchObject({ status: "failed", locked_until: null });
    expect(world.tables.episodes[0].error).toBeTruthy();
    expect(world.tables.lines.filter((l) => !l.audio_url)).toHaveLength(1);

    const server = new Server(world);
    const { POST } = await server.load(() => import("@/app/api/episodes/[id]/retry/route"));
    await POST(new Request("http://app.test", { method: "POST" }), { params: Promise.resolve({ id: EPISODE }) });
    await Promise.all(server.background);
    expectFinished(world);
    expect(server.paid).toEqual({ outline: 0, segment: 0, quiz: 0, speak: 1 });
  });
});
