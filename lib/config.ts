/** Choices the listener makes. Safe to import from the browser. */

export type Speaker = "A" | "B";

/** `color` is the tape's shell. White text is readable on every one of them. */
export const LANGUAGES = [
  { id: "hinglish", name: "Hinglish", native: "Hinglish", code: "hi-IN", color: "#b80f52" },
  { id: "hindi", name: "Hindi", native: "हिन्दी", code: "hi-IN", color: "#c03a0c" },
  { id: "marathi", name: "Marathi", native: "मराठी", code: "mr-IN", color: "#7a2e8e" },
  { id: "bengali", name: "Bengali", native: "বাংলা", code: "bn-IN", color: "#0b6e5e" },
  { id: "tamil", name: "Tamil", native: "தமிழ்", code: "ta-IN", color: "#a01522" },
  { id: "telugu", name: "Telugu", native: "తెలుగు", code: "te-IN", color: "#1d4e9e" },
  { id: "kannada", name: "Kannada", native: "ಕನ್ನಡ", code: "kn-IN", color: "#875600" },
  { id: "malayalam", name: "Malayalam", native: "മലയാളം", code: "ml-IN", color: "#1b6b34" },
  { id: "gujarati", name: "Gujarati", native: "ગુજરાતી", code: "gu-IN", color: "#3b34a6" },
  { id: "punjabi", name: "Punjabi", native: "ਪੰਜਾਬੀ", code: "pa-IN", color: "#0f6080" },
  { id: "odia", name: "Odia", native: "ଓଡ଼ିଆ", code: "od-IN", color: "#6b4022" },
] as const;
export type Language = (typeof LANGUAGES)[number];
export type LanguageId = Language["id"];
export const LANGUAGE_IDS = LANGUAGES.map((l) => l.id) as [LanguageId, ...LanguageId[]];
export const languageOf = (id: string): Language =>
  LANGUAGES.find((l) => l.id === id) ?? LANGUAGES[0];

/** Languages a chapter can be written in. Document AI reads best when told which. */
export const SOURCE_LANGUAGES = [
  { code: "en-IN", name: "English" },
  { code: "hi-IN", name: "Hindi" },
  { code: "mr-IN", name: "Marathi" },
  { code: "bn-IN", name: "Bengali" },
  { code: "ta-IN", name: "Tamil" },
  { code: "te-IN", name: "Telugu" },
  { code: "kn-IN", name: "Kannada" },
  { code: "ml-IN", name: "Malayalam" },
  { code: "gu-IN", name: "Gujarati" },
  { code: "pa-IN", name: "Punjabi" },
  { code: "od-IN", name: "Odia" },
] as const;
export const SOURCE_CODES = SOURCE_LANGUAGES.map((l) => l.code) as unknown as [string, ...string[]];

export type Host = {
  name: string;
  /** Hindi and Marathi verbs change with the speaker's gender, so the script writer needs it. */
  gender: "female" | "male";
  role: string;
  /** Bulbul v3 speaker. */
  voice: string;
  pace: number;
};
export type Style = {
  id: "classroom" | "chai" | "exam";
  name: string;
  blurb: string;
  mood: string;
  hosts: Record<Speaker, Host>;
};

// One woman and one man in every pair, so the listener always knows who is talking.
export const STYLES: readonly Style[] = [
  {
    id: "classroom",
    name: "Classroom",
    blurb: "A patient teacher and a curious student",
    mood: "Warm and unhurried. The teacher builds each idea up from something familiar.",
    hosts: {
      A: { name: "Roopa", gender: "female", role: "a patient teacher", voice: "roopa", pace: 1 },
      B: { name: "Aayan", gender: "male", role: "a curious student who asks what listeners would", voice: "aayan", pace: 1.05 },
    },
  },
  {
    id: "chai",
    name: "Chai pe charcha",
    blurb: "Two friends who don't quite agree",
    mood: "A friendly argument over chai. They tease each other and test every claim.",
    hosts: {
      A: { name: "Rahul", gender: "male", role: "an optimistic friend who loves the idea", voice: "rahul", pace: 1.05 },
      B: { name: "Ishita", gender: "female", role: "a sceptical friend who needs convincing", voice: "ishita", pace: 1.05 },
    },
  },
  {
    id: "exam",
    name: "Exam revision",
    blurb: "A topper and a panicking classmate",
    mood: "The night before the exam. Fast, key points only, with quick memory tricks.",
    hosts: {
      A: { name: "Shreya", gender: "female", role: "a fast-talking topper", voice: "shreya", pace: 1.15 },
      B: { name: "Varun", gender: "male", role: "a panicking classmate", voice: "varun", pace: 1.15 },
    },
  },
];
export type StyleId = Style["id"];
export const STYLE_IDS = STYLES.map((s) => s.id) as [StyleId, ...StyleId[]];
export const styleOf = (id: string): Style => STYLES.find((s) => s.id === id) ?? STYLES[0];

export const MINUTES = [5, 10, 15] as const;
export type Minutes = (typeof MINUTES)[number];
/** Longer episodes cover more ideas and leave more questions behind. */
export const PLAN: Record<Minutes, { ideas: number; questions: number }> = {
  5: { ideas: 4, questions: 6 },
  10: { ideas: 5, questions: 8 },
  15: { ideas: 6, questions: 10 },
};
export const WORDS_PER_MINUTE = 130;

export const MAX_PAGES = 20;
export const MAX_PHOTOS = 10;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MIN_CHAPTER_CHARS = 300;
export const MAX_CHAPTER_CHARS = 120_000;
/** Saaras accepts 30 seconds per request; stop a little early. */
export const MAX_RECORDING_SECONDS = 28;
/** Longest typed doubt or answer: about what fits in a recording. */
export const MAX_TYPED = 600;
export const QUIZ_SIZE = 5;
