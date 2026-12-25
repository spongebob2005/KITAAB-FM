/** Puts the next quiz in the listener's calendar, since a web page can't ring by itself tomorrow. */
export const Reminder = ({ chapterId }: { chapterId: string }) => (
  <p className="flex flex-wrap items-center gap-x-4">
    <span>Remind me when it&apos;s due:</span>
    <a className="link inline-flex min-h-11 items-center" href={`/api/reminder/${chapterId}?to=google`} target="_blank" rel="noreferrer">
      Google Calendar
    </a>
    <a className="link inline-flex min-h-11 items-center" href={`/api/reminder/${chapterId}`}>
      Other calendar
    </a>
  </p>
);
