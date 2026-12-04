import { ImageResponse } from "next/og";

export const alt =
  "Meet-O-Mania — Free AI Study Rooms, Live Whiteboard & Pomodoro Video Calls";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const BADGES = [
  { label: "Free Forever", accent: "#EF233C" },
  { label: "Zero Downloads", accent: "#FACC15" },
  { label: "Meet Master AI", accent: "#EF233C" },
  { label: "PDF Export", accent: "#FACC15" },
];

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          backgroundColor: "#0F0F11",
          backgroundImage:
            "radial-gradient(circle at 12% 10%, rgba(239, 35, 60, 0.22), transparent 45%), radial-gradient(circle at 88% 8%, rgba(250, 204, 21, 0.16), transparent 42%)",
          color: "#F5F5F7",
          fontFamily:
            'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          position: "relative",
        }}
      >
        {/* Top Accent Bar */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 6,
            display: "flex",
            background: "linear-gradient(90deg, #FF4518 0%, #EF233C 50%, #FACC15 100%)",
          }}
        />

        {/* Brand Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <svg
              width="52"
              height="52"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <rect
                x="0.5"
                y="0.5"
                width="23"
                height="23"
                rx="6"
                fill="#070709"
                stroke="rgba(255,255,255,0.18)"
              />
              <path
                d="M5.5 18V6.5L12 13.5"
                stroke="#EF233C"
                strokeWidth="2.4"
                strokeLinecap="square"
                strokeLinejoin="miter"
              />
              <path
                d="M12 13.5L18.5 6.5V18"
                stroke="#FACC15"
                strokeWidth="2.4"
                strokeLinecap="square"
                strokeLinejoin="miter"
              />
              <circle cx="12" cy="18.2" r="1.2" fill="#F5F5F7" />
            </svg>
            <div
              style={{
                display: "flex",
                fontSize: 38,
                fontWeight: 800,
                letterSpacing: "-0.03em",
              }}
            >
              <span style={{ color: "#EF233C" }}>Meet</span>
              <span style={{ color: "#F5F5F7" }}>-O-</span>
              <span style={{ color: "#FACC15" }}>Mania</span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 18px",
              borderRadius: 999,
              backgroundColor: "#141418",
              border: "1px solid rgba(250, 204, 21, 0.35)",
              color: "#FACC15",
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            LIVE STUDY STUDIO
          </div>
        </div>

        {/* Center Headline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 20,
            maxWidth: 1020,
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 60,
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.035em",
              color: "#F5F5F7",
            }}
          >
            AI Study Rooms, Live Whiteboard &amp; Pomodoro Video Calls
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 25,
              lineHeight: 1.4,
              color: "#9E9EA9",
            }}
          >
            Collaborate in real time with WebRTC video, synced focus timers, inline notes with PDF
            export, and KaTeX-ready AI tutoring.
          </div>
        </div>

        {/* Feature Badges + Domain */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            paddingTop: 22,
            borderTop: "1px solid rgba(255, 255, 255, 0.1)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            {BADGES.map((badge) => (
              <div
                key={badge.label}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 16px",
                  borderRadius: 12,
                  backgroundColor: "#141418",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                  fontSize: 18,
                  fontWeight: 700,
                  color: "#F5F5F7",
                }}
              >
                <span
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 999,
                    backgroundColor: badge.accent,
                  }}
                />
                <span>{badge.label}</span>
              </div>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              fontSize: 20,
              fontWeight: 700,
              color: "#9E9EA9",
            }}
          >
            meetomania.vercel.app
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
