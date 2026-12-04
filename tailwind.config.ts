import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        void: "#070709",
        surface: "#0E0E11",
        elevated: "#141418",
        interactive: "#1B1B21",
        ink: "#F5F5F7",
        ash: "#9E9EA9",
        muted: "#5E5E69",
        ember: "#EF233C",
        molten: "#FF4518",
        crimson: "#991B1B",
        gold: "#FACC15",
        "gold-warm": "#FFB800",
        break: "#F59E0B",
      },
      boxShadow: {
        "surface-inset": "inset 0 1px 0 rgba(255, 255, 255, 0.05)",
        "ember-rim": "0 0 20px rgba(239, 35, 60, 0.18)",
        "gold-rim": "0 0 18px rgba(250, 204, 21, 0.14)",
      },
    },
  },
  plugins: [],
};

export default config;
