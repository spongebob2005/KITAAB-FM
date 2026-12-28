import { expect, it } from "vitest";
import { AVATARS, cleanName, isName, meFrom, register } from "@/lib/listener";

const ok = (raw: string) => isName(cleanName(raw));

it("accepts names in any script and refuses ones that show nothing", () => {
  for (const name of ["Asha", "श्रद्धा", "தமிழ்", "R2", " Asha  Rao "]) expect(ok(name)).toBe(true);
  for (const name of ["", "   ", "\u202e\u200f", "...", "a".repeat(25)]) expect(ok(name)).toBe(false);
});

it("keeps a name on one line and in reading order", () => {
  expect(cleanName(" Asha\n\tRao ")).toBe("Asha Rao");
  expect(cleanName("Asha\u202egnp")).toBe("Ashagnp");
});

it("falls back to a known face", () => {
  expect(meFrom({ name: "Asha", avatar: "dragon" })).toEqual({ name: "Asha", avatar: AVATARS[0] });
  expect(meFrom(null)).toBeNull();
});

it("rules the register from last Monday to this Sunday", () => {
  const monday = register([], new Date(2026, 11, 28, 0, 5));
  expect(monday.map((d) => d.date)).toEqual([21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 1, 2, 3]);
  expect(monday.map((d) => d.state).join()).toBe([...Array(7).fill("past"), "today", ...Array(6).fill("ahead")].join());
  const sunday = register([], new Date(2026, 11, 27, 23, 55));
  expect(sunday.at(-1)).toMatchObject({ date: 27, state: "today" });
  expect(sunday[0].date).toBe(14);
});

it("ticks a day once, by the listener's own midnight", () => {
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 30).toISOString();
  const days = register([at(28, 0), at(28, 9), at(26, 23)], new Date(2026, 11, 28, 12));
  expect(days.filter((d) => d.came).map((d) => d.date)).toEqual([26, 28]);
});
