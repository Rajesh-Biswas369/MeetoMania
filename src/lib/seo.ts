export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://meetomania.vercel.app"
).replace(/\/+$/, "");

export const SITE_NAME = "Meet-O-Mania";

export const SITE_TITLE_DEFAULT =
  "Meet-O-Mania — Free AI Study Rooms, Live Whiteboard & Pomodoro Video Calls";

export const SITE_DESCRIPTION =
  "Meet-O-Mania — creator : @rajeshbiswas0510. Free WebRTC group study rooms, live vector whiteboard with PDF export, Pomodoro timers & Meet Master AI.";

export const STATIC_LAST_MODIFIED = "2026-12-07T00:00:00.000Z";

export const SITE_KEYWORDS = [
  "free online study rooms",
  "collaborative whiteboard with PDF export",
  "AI study tutor",
  "Pomodoro video meetings",
  "student study together app",
  "browser break games",
  "Meet-O-Mania",
  "Meetomania",
  "@rajeshbiswas0510",
  "Rajesh Biswas",
  "WebRTC study room",
  "synchronized Pomodoro timer",
  "KaTeX AI math tutor",
];

export interface SeoFaqItem {
  question: string;
  answer: string;
}

export const HOMEPAGE_FAQS: SeoFaqItem[] = [
  {
    question: "Is Meet-O-Mania completely free to use for group study?",
    answer:
      "Yes. Meet-O-Mania runs directly in your browser at zero cost with peer-to-peer WebRTC video calls, synced timers, collaborative whiteboards, and Google sign-in—no paid tier or desktop download required.",
  },
  {
    question: "How does the collaborative whiteboard and PDF export work?",
    answer:
      "Every study room includes a multi-page 1280x720 vector whiteboard supporting freehand ink, shapes, matte chalkboard or math grid backgrounds, Google-Docs-style inline rich text boxes, and one-click PNG or PDF export.",
  },
  {
    question: "What can Meet Master AI help with during a study session?",
    answer:
      "Meet Master AI streams step-by-step KaTeX math, physics, and coding explanations from text questions, uploaded study images, or a live snapshot of your shared whiteboard.",
  },
  {
    question: "How do synced Pomodoro timers and shared study goals work?",
    answer:
      "Starting a Pomodoro or custom countdown casts the clock to the center stage for everyone in the room alongside a per-participant shared goals table where members can add tasks and tick off completed items live.",
  },
  {
    question: "Can I join a room if my camera or microphone permission is blocked initially?",
    answer:
      "Yes. You can enter any study session from the pre-join lobby with mic and camera off, and enable either device later inside the room whenever you grant browser permissions.",
  },
  {
    question: "What data does Meet-O-Mania collect when signing in with Google?",
    answer:
      "Meet-O-Mania uses Google Sign-In strictly to read your basic profile (name, email address, and avatar) so it can create your permanent 6-character MM ID, secure room access, and persist your study room history.",
  },
];
