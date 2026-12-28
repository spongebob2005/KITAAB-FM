import type { AvatarId } from "@/lib/listener";

export const AVATAR_NAMES: Record<AvatarId, string> = {
  owl: "Owl",
  tiger: "Tiger",
  elephant: "Elephant",
  parrot: "Parrot",
  cow: "Cow",
  monkey: "Monkey",
  cat: "Cat",
  peacock: "Peacock",
};

const INK = "#17201d";
const PAPER = "#fbf8ec";
const Eyes = ({ x, y, r = 3.8, fill = INK }: { x: number; y: number; r?: number; fill?: string }) => (
  <g fill={fill}>
    <circle cx={48 - x} cy={y} r={r} />
    <circle cx={48 + x} cy={y} r={r} />
  </g>
);
/** The same shape on both sides of the face. */
const Pair = ({ children }: { children: React.ReactNode }) => (
  <>
    {children}
    <g transform="translate(96) scale(-1 1)">{children}</g>
  </>
);

type Drawing = { ground: string; phones: string; coat: string; face: React.ReactNode };

/** Everyone wears headphones. Drawn on a 96 grid with the head around 48, 54. */
const FACES: Record<AvatarId, Drawing> = {
  owl: {
    ground: "#86b6ea",
    phones: "#b80f52",
    coat: "#7a4a2b",
    face: (
      <>
        <Pair>
          <path d="M23 44 25 21 46 32Z" fill="#7a4a2b" />
        </Pair>
        <ellipse cx="48" cy="55" rx="27" ry="26" fill="#7a4a2b" />
        <ellipse cx="48" cy="76" rx="14" ry="9" fill="#c98d58" />
        <Eyes x={11} y={51} r={12} fill={PAPER} />
        <Eyes x={9.5} y={52} r={5.5} />
        <path d="M43 60h10l-5 10z" fill="#ff9d1f" />
      </>
    ),
  },
  tiger: {
    ground: "#2b3a9e",
    phones: "#ffc21a",
    coat: "#f08a24",
    face: (
      <>
        <Pair>
          <circle cx="29" cy="33" r="9" fill="#f08a24" />
          <circle cx="29" cy="33" r="4.500" fill={PAPER} />
        </Pair>
        <circle cx="48" cy="55" r="27" fill="#f08a24" />
        <ellipse cx="48" cy="69" rx="15" ry="11" fill={PAPER} />
        <path d="M48 30v11M39 32l3 8M57 32l-3 8M27 60l8-1M29 68l7-3M69 60l-8-1M67 68l-7-3" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        <Eyes x={10.5} y={52} />
        <path d="M42.500 62h11L48 68z" fill="#b80f52" />
        <path d="M48 68v3q-3 4-7 2M48 71q3 4 7 2" fill="none" stroke={INK} strokeWidth="2.200" strokeLinecap="round" />
      </>
    ),
  },
  elephant: {
    ground: "#b80f52",
    phones: "#ffc21a",
    coat: "#a9bbc3",
    face: (
      <>
        <Pair>
          <ellipse cx="22" cy="51" rx="16" ry="20" fill="#8da2ac" />
        </Pair>
        <ellipse cx="48" cy="48" rx="22" ry="23" fill="#a9bbc3" />
        <Pair>
          <path d="M37 66q-1 9-7 11" fill="none" stroke={PAPER} strokeWidth="5" strokeLinecap="round" />
        </Pair>
        <path d="M48 58v18q0 10 11 8" fill="none" stroke="#8da2ac" strokeWidth="15" strokeLinecap="round" />
        <path d="M48 57v18q0 9 11 8" fill="none" stroke="#a9bbc3" strokeWidth="12" strokeLinecap="round" />
        <path d="M44 67h8M44 74h8" stroke="#8da2ac" strokeWidth="2" strokeLinecap="round" />
        <Eyes x={12} y={49} />
      </>
    ),
  },
  parrot: {
    ground: "#10322b",
    phones: "#ffc21a",
    coat: "#4bb04f",
    face: (
      <>
        <path d="M47 34q-9-10 2-22 0 7 7 9 0 8-5 13z" fill="#4bb04f" />
        <circle cx="48" cy="55" r="27" fill="#4bb04f" />
        <path d="M24 72q24 16 48 0" fill="none" stroke="#b80f52" strokeWidth="5" />
        <Eyes x={14} y={49} r={8} fill={PAPER} />
        <Eyes x={13} y={50} />
        <path d="M38 53q10-9 20 0 2 13-9 22-13-8-11-22z" fill="#e2362f" />
        <path d="M39 61q9 4 18 0" fill="none" stroke="#9b1420" strokeWidth="2.200" />
      </>
    ),
  },
  cow: {
    ground: "#1f8a70",
    phones: "#b80f52",
    coat: PAPER,
    face: (
      <>
        <Pair>
          <path d="M34 34Q21 30 23 14q6 9 17 14z" fill="#e9c98f" />
        </Pair>
        <ellipse cx="48" cy="53" rx="24" ry="27" fill={PAPER} />
        <path d="M50 27q21 1 22 26-4 9-13 7-12-4-9-33z" fill="#8a5432" />
        <ellipse cx="48" cy="71" rx="19" ry="12" fill="#f2a7b5" />
        <Eyes x={11} y={51} r={5.5} fill={PAPER} />
        <Eyes x={11} y={51} />
        <Eyes x={7} y={69} r={2.6} fill="#a8485e" />
        <path d="M42 77q6 4 12 0" fill="none" stroke="#a8485e" strokeWidth="2.200" strokeLinecap="round" />
      </>
    ),
  },
  monkey: {
    ground: "#ff9a76",
    phones: "#2b3a9e",
    coat: "#6b3f26",
    face: (
      <>
        <path d="M42 32q2-9 11-10-3 4 0 6 5 0 7 4z" fill="#6b3f26" />
        <circle cx="48" cy="55" r="27" fill="#6b3f26" />
        <Eyes x={9} y={51} r={12} fill="#f3cda6" />
        <ellipse cx="48" cy="67" rx="18" ry="13" fill="#f3cda6" />
        <Eyes x={9} y={51} />
        <Eyes x={3} y={61} r={1.7} fill="#6b3f26" />
        <path d="M38 68q10 10 20 0" fill="none" stroke="#6b3f26" strokeWidth="3" strokeLinecap="round" />
      </>
    ),
  },
  cat: {
    ground: "#f2a7b5",
    phones: "#10322b",
    coat: "#33283a",
    face: (
      <>
        <Pair>
          <path d="M22 50 23 21 45 34Z" fill="#33283a" />
          <path d="M27 38 28 29 36 34Z" fill="#f2a7b5" />
        </Pair>
        <ellipse cx="48" cy="56" rx="27" ry="25" fill="#33283a" />
        <Pair>
          <ellipse cx="37" cy="53" rx="7" ry="7.500" fill="#ffc21a" />
          <ellipse cx="38" cy="53" rx="2.200" ry="6" fill={INK} />
          <path d="M31 66 21 64M31 70 22 72" stroke={PAPER} strokeWidth="2" strokeLinecap="round" />
        </Pair>
        <path d="M44 62h8l-4 5z" fill="#f2a7b5" />
        <path d="M48 67q-3 5-7 2M48 67q3 5 7 2" fill="none" stroke={PAPER} strokeWidth="2.200" strokeLinecap="round" />
      </>
    ),
  },
  peacock: {
    ground: "#8fd6c6",
    phones: "#b80f52",
    coat: "#2447b5",
    face: (
      <>
        <path d="M48 32 33 9M48 32V5M48 32 63 9" stroke="#2447b5" strokeWidth="2.500" />
        {[
          [33, 9],
          [48, 6],
          [63, 9],
        ].map(([x, y]) => (
          <g key={x}>
            <circle cx={x} cy={y} r="5" fill="#1f8a70" />
            <circle cx={x} cy={y} r="2.300" fill="#ffc21a" />
          </g>
        ))}
        <ellipse cx="48" cy="55" rx="25" ry="27" fill="#2447b5" />
        <Eyes x={12} y={51} r={9} fill={PAPER} />
        <Eyes x={11} y={52} r={4.2} />
        <path d="M40 60q8-6 16 0l-8 15z" fill="#ffb347" />
        <path d="M41 63q7 3 14 0" fill="none" stroke="#a8651a" strokeWidth="2" />
      </>
    ),
  },
};

/** One listener's face. Without an id it's an empty pair of headphones. The name beside it does the talking for screen readers. */
export function Avatar({ id, className = "size-10" }: { id?: AvatarId | null; className?: string }) {
  const { ground, phones, coat, face } = id ? FACES[id] : { ground: "#d9dcd3", phones: "#3c5a51", coat: PAPER, face: <circle cx="48" cy="55" r="26" fill={PAPER} /> };
  return (
    <svg viewBox="0 0 96 96" aria-hidden className={`block shrink-0 overflow-hidden rounded-full ${className}`} style={{ background: ground }}>
      <path d="M8 100Q12 78 48 78T88 100Z" fill={coat} />
      {face}
      <path d="M17 54V48a31 31 0 0 1 62 0v6" fill="none" stroke={phones} strokeWidth="6" />
      <rect x="10" y="44" width="14" height="24" rx="6" fill={phones} />
      <rect x="72" y="44" width="14" height="24" rx="6" fill={phones} />
    </svg>
  );
}
