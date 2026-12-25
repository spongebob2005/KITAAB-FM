/** Drawn on a 24px grid with a stroke that matches the weight of button text. */
function Icon({ children, className = "size-5" }: { children: React.ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}
type Props = { className?: string };

export const PlayIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
  </Icon>
);
export const PauseIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M8 5.5v13M16 5.5v13" strokeWidth={4} />
  </Icon>
);
export const BackIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M18.5 6v12L9 12z" fill="currentColor" />
    <path d="M5.5 6v12" />
  </Icon>
);
export const SkipIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M5.5 6v12l9.5-6z" fill="currentColor" />
    <path d="M18.5 6v12" />
  </Icon>
);
export const CheckIcon = (p: Props) => (
  <Icon {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" strokeWidth={3} />
  </Icon>
);
export const PlusIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M12 5v14M5 12h14" strokeWidth={3} />
  </Icon>
);
export const BookIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M12 6.5C10 5 7 4.5 3.5 4.5v13c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-13c-3.5 0-6.5.5-8.5 2zM12 6.5v13" />
  </Icon>
);
