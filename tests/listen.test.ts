import { statSync } from "node:fs";
import { expect, it } from "vitest";
import { forGuests, SAMPLE_TAPE } from "@/lib/episode-view";
import type { EpisodeView } from "@/lib/views";

it("gives guests the tape without the chapter behind it", () => {
  const mine: EpisodeView = {
    ...SAMPLE_TAPE,
    id: "episode-id",
    shareId: "share-id",
    chapter: { id: "chapter-id", title: "Keys" },
    ideas: [{ title: "Why", sources: ["private notes"] }],
  };
  const theirs = forGuests(mine, "share-id");
  expect(theirs.id).toBe("share-id");
  expect(theirs.lines).toEqual(mine.lines);
  expect(theirs.chapter.title).toBe("Keys");
  expect(JSON.stringify(theirs)).not.toMatch(/episode-id|chapter-id|private notes/);
});

it("ships a sample tape with every clip it names", () => {
  expect(SAMPLE_TAPE.lines.length).toBeGreaterThan(20);
  for (const line of SAMPLE_TAPE.lines) {
    expect(statSync(`public${line.url}`).size).toBeGreaterThan(1000);
    expect(line.durationMs).toBeGreaterThan(300);
    expect(SAMPLE_TAPE.ideas[line.idea]).toBeDefined();
  }
});
