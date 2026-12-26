import { expect, it } from "vitest";
import { reminderTime, toGoogle, toIcs } from "@/lib/calendar";

const now = new Date("2026-12-25T06:00:00.000Z");
const at = new Date("2026-12-26T06:05:00.000Z");
const reminder = { id: "abc", title: "Keys, joins; and\nमानकीकरण ".repeat(5), at, link: "https://example.com/quiz/abc" };

it("reminds at the next question, or in a day when that has passed", () => {
  expect(reminderTime(at.toISOString(), now)).toEqual(at);
  expect(reminderTime("2026-12-24T00:00:00Z", now).toISOString()).toBe("2026-12-26T06:00:00.000Z");
  expect(reminderTime(undefined, now).toISOString()).toBe("2026-12-26T06:00:00.000Z");
});

it("writes a file calendars accept", () => {
  const ics = toIcs(reminder, now);
  const lines = ics.split("\r\n");
  for (const line of lines) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  expect(ics).not.toMatch(/[^\r]\n/);
  const whole = ics.replace(/\r\n /g, "");
  expect(whole).toContain("DTSTART:20261226T060500Z\r\nDTEND:20261226T061000Z");
  expect(whole).toContain("SUMMARY:Rewind: Keys\\, joins\\; and मानकीकरण");
  expect(whole).toContain("URL:https://example.com/quiz/abc");
});

it("never cuts an emoji in half", () => {
  const title = "🎉".repeat(60);
  expect(toIcs({ ...reminder, title }, now).replace(/\r\n /g, "")).toContain(`SUMMARY:Rewind: ${"🎉".repeat(39)}…`);
});

it("fills in Google Calendar", () => {
  const url = new URL(toGoogle(reminder));
  expect(url.searchParams.get("dates")).toBe("20261226T060500Z/20261226T061000Z");
  expect(url.searchParams.get("details")).toContain(reminder.link);
});
