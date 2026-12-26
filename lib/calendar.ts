import { addDays } from "./srs";

export type Reminder = { id: string; title: string; at: Date; link: string };

const MINUTES = 5;
const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
// Drops half an emoji left by the cut.
const name = (r: Reminder) => `Rewind: ${r.title.length > 80 ? `${r.title.slice(0, 79).replace(/[\ud800-\udbff]$/, "")}…` : r.title}`;
const details = (r: Reminder) => `Your Kitaab FM quiz is ready. Answer out loud, in your own words: ${r.link}`;
const end = (r: Reminder) => new Date(r.at.getTime() + MINUTES * 60_000);

/** When to remind: at the next question, or a day from now if that moment has passed. */
export const reminderTime = (nextDue: string | undefined, now: Date) =>
  nextDue && new Date(nextDue) > now ? new Date(nextDue) : addDays(now, 1);

/** Lines may hold 75 bytes; the rest goes on lines that start with a space. An Indian letter takes three bytes. */
function fold(line: string): string {
  let out = "";
  let room = 75;
  for (const letter of line) {
    const size = Buffer.byteLength(letter);
    if (size > room) {
      out += "\r\n ";
      room = 74;
    }
    out += letter;
    room -= size;
  }
  return out;
}

/** An event with an alarm, in the format every calendar app opens. */
export function toIcs(r: Reminder, now: Date): string {
  const plain = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\s*\n\s*/g, " ");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Kitaab FM//Quiz reminder//EN",
    "BEGIN:VEVENT",
    `UID:${r.id}@kitaab-fm`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(r.at)}`,
    `DTEND:${stamp(end(r))}`,
    `SUMMARY:${plain(name(r))}`,
    `DESCRIPTION:${plain(details(r))}`,
    `URL:${r.link}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:PT0S",
    `DESCRIPTION:${plain(name(r))}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}

/** Google Calendar on Android can't open calendar files, so it gets a link with the event filled in. */
export function toGoogle(r: Reminder): string {
  const query = new URLSearchParams({ action: "TEMPLATE", text: name(r), dates: `${stamp(r.at)}/${stamp(end(r))}`, details: details(r) });
  return `https://calendar.google.com/calendar/render?${query}`;
}
