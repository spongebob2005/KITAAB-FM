import { useId, ViewTransition } from "react";
import { languageOf, type LanguageId, type Minutes } from "@/lib/config";

/** Tape wound on a reel, by how much of the episode is on it. Areas add up, so the reels trade tape as real ones do. */
const FULL = 230;
const EMPTY = 96;
const wound = (share: number) => Math.sqrt(EMPTY ** 2 + (FULL ** 2 - EMPTY ** 2) * share);

/** Handwriting that fits the label: one line if it can, otherwise two. Marks above and below take no width; Indian letters are wider. */
export function handwriting(title: string, lines = 2): React.CSSProperties {
  const letters = title.replace(/\p{Mn}/gu, "");
  const width = Math.max(letters.length, 1) * 0.52 + (letters.match(/[\u0900-\u0dff]/g)?.length ?? 0) * 0.14;
  const one = Math.min(7.4, 66 / width);
  if (one >= 4.3 || lines === 1) return { fontSize: `${Math.max(one, 3.6)}cqw`, whiteSpace: "nowrap" };
  return { fontSize: `${Math.min(Math.max(118 / width, 3.4), 4.3)}cqw`, lineHeight: 1.35 };
}

/**
 * An episode, drawn as the tape it's on. The shell takes its colour from the language.
 * `name` ties two drawings of the same tape together, so it travels between pages.
 */
export function Cassette({
  title,
  language,
  minutes,
  progress = 0,
  motion,
  name,
}: {
  /** Text for the label, or the field that writes on it. */
  title: string | React.ReactElement;
  language?: LanguageId | null;
  minutes?: Minutes;
  progress?: number;
  /** Rewinds without end while something loads, or briefly as a quiz moves back through the tape. */
  motion?: "play" | "rewind" | "rewind-once";
  name?: string;
}) {
  const id = useId();
  const shell = `${id}s`;
  const pill = `${id}p`;
  const shade = `${id}g`;
  const lang = language ? languageOf(language) : null;
  const drawing = (
    <div className="tape" data-motion={motion} style={lang ? ({ "--shell": lang.color } as React.CSSProperties) : undefined}>
      <svg viewBox="0 0 1000 640" aria-hidden>
        <defs>
          <clipPath id={shell}>
            <rect width="1000" height="640" rx="34" />
          </clipPath>
          <clipPath id={pill}>
            <rect x="205" y="212" width="590" height="136" rx="68" />
          </clipPath>
          <linearGradient id={shade} x2="0" y2="1">
            <stop stopColor="#fff" stopOpacity=".22" />
            <stop offset=".3" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopOpacity=".25" />
          </linearGradient>
        </defs>
        <g clipPath={`url(#${shell})`}>
          <rect className="shell" width="1000" height="640" />
          <rect width="1000" height="640" fill={`url(#${shade})`} />
          <path d="M0 34Q0 0 34 0H966Q1000 0 1000 34" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="7" />
          <path d="M172 640 206 508H794L828 640Z" opacity=".2" />
          <path d="M206 508H794" stroke="#fff" strokeOpacity=".35" strokeWidth="4" />
        </g>
        {[
          [26, 28],
          [974, 28],
          [26, 612],
          [974, 612],
          [500, 560],
        ].map(([x, y]) => (
          <g key={`${x},${y}`} transform={`translate(${x} ${y})`}>
            <circle r="12" opacity=".28" />
            <path d="M-6-6 6 6M6-6-6 6" stroke="#fff" strokeOpacity=".55" strokeWidth="3.5" />
          </g>
        ))}
        <g fill="#120d0b">
          <circle cx="290" cy="590" r="19" />
          <circle cx="710" cy="590" r="19" />
          <rect x="385" y="572" width="30" height="30" rx="5" />
          <rect x="585" y="572" width="30" height="30" rx="5" />
        </g>
        {/* The paper label */}
        <rect x="52" y="48" width="896" height="436" rx="22" opacity=".2" />
        <rect x="52" y="44" width="896" height="436" rx="22" fill="var(--color-paper)" />
        <path d="M52 380H948V458Q948 480 926 480H74Q52 480 52 458Z" fill="var(--color-ink)" />
        <rect x="52" y="366" width="896" height="16" fill="var(--color-haldi)" />
        <rect className="shell" x="52" y="350" width="896" height="16" />
        <path d="M175 178H855" stroke="#9fb0d8" strokeWidth="3" />
        <text x="74" y="164" fontSize="80" fontWeight="800" fill="var(--color-ink)" style={{ fontStretch: "125%" }}>
          A
        </text>
        {minutes && (
          <text x="921" y="446" textAnchor="end" fontSize="46" fontWeight="800" fill="var(--color-haldi)" style={{ fontStretch: "125%" }}>
            C-{minutes}
          </text>
        )}
        {/* The window and its reels */}
        <rect x="199" y="206" width="602" height="148" rx="74" fill="#c9c4b0" />
        <rect x="205" y="212" width="590" height="136" rx="68" fill="#1a1512" />
        <g clipPath={`url(#${pill})`} fill="#4a2f26" stroke="#6e4a3d" strokeWidth="3">
          <circle cx="288" cy="280" r={wound(1 - progress)} />
          <circle cx="712" cy="280" r={wound(progress)} />
          <path d="M420 200 370 360H440L490 200Z" fill="#fff" stroke="none" opacity=".13" />
        </g>
        {[288, 712].map((x) => (
          <g key={x} transform={`translate(${x} 280)`}>
            <circle r="50" fill="#f6f3e6" stroke="#c9c4b0" strokeWidth="3" />
            <g className="hub">
              <circle r="39" fill="#1a1512" />
              {[0, 60, 120, 180, 240, 300].map((turn) => (
                <rect key={turn} x="-6" y="-39" width="12" height="17" rx="3" fill="#f6f3e6" transform={`rotate(${turn})`} />
              ))}
            </g>
          </g>
        ))}
      </svg>
      <div className="tape-title">
        {typeof title === "string" ? (
          <span className="line-clamp-2 w-full wrap-anywhere" title={title} style={handwriting(title)}>
            {title}
          </span>
        ) : (
          title
        )}
      </div>
      {lang && (
        <span className="tape-language" aria-hidden>
          {lang.native}
        </span>
      )}
    </div>
  );
  return name ? (
    <ViewTransition name={name} share="tape-travels" default="none">
      {drawing}
    </ViewTransition>
  ) : (
    drawing
  );
}
