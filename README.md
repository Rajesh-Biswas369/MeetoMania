# Meet-O-Mania — Collaborative Study & Video Studio

**Meet-O-Mania** is a Google Meet–style real-time collaborative study studio built on a **hybrid architecture**:

- **Web App & API Routes (Vercel):** Next.js (App Router, TypeScript), Tailwind CSS, MongoDB/Mongoose, NextAuth Google OAuth + demo email login, and **Meet Master AI** powered by `@google/genai` (`gemini-4-hydrogen` on `v1beta`).
- **Real-Time Socket.IO Service (Render):** Standalone Node.js + Socket.IO microservice inside `socket-server/` powering WebRTC signaling, live `MM ID` invites, room-wide synced Pomodoro & Countdown/Stopwatch timers, multi-page Whiteboard sync, Chat, and 50Hz break-time multiplayer games (**Table Tennis** & **Badminton**).

## Key Features

- **Branded Authentication & Permanent 6-Char `MM ID`:** Sign in with **"Continue with Meet-O-Mania"** (Google OAuth or demo credentials `xyz223@gmail.com` / `xyz223@`). First-time sign-in provisions a collision-safe 6-character `MM ID` excluding ambiguous characters (`0, O, 1, I, L`).
- **Live 6-Char ID Invitations:** Invite friends directly by `MM ID` or room link; online users receive instant animated notifications with a synthesized Web Audio API chime, while offline invites wait in their Dashboard inbox (with a 24-hour MongoDB TTL index).
- **Adaptive WebRTC Rooms & Screen Sharing:** Pre-Join Lobby with device selectors, active-speaker detection (`AnalyserNode`), local-only Enlarge / Minimize / Hide participant controls, Participants Drawer, and `360p @ 15fps` eco throttling for 5+ participant rooms.
- **Stage-Casted Synchronized Timers:** Pomodoro and Countdown/Stopwatch timers cast onto the central stage with circular progress rings and shared study goals.
- **Collaborative Multi-Page Whiteboard with PDF Export:** Matte Charcoal, Crisp White, Math Grid, and Dot Grid canvases synced over Socket.IO, multi-page add/delete scrolling, high-resolution `2x` multi-page **PDF export** (`jsPDF`), and PNG vision analysis with Meet Master AI.
- **Meet Master AI (`gemini-4-hydrogen`):** Streaming multimodal tutor (`POST /api/ai/meet-master`) using `v1beta`, supporting `medium` / `high` / `xhigh` thinking depth, image/PDF attachments, KaTeX math rendering, and Share-to-Chat / Save-to-Notes hooks.
- **Break-Time Multiplayer Mini-Games:** 50Hz server-physics **Table Tennis** and **Badminton** playable with cursor movement + left-click shooting as well as keyboard controls.

---

## Local Development (Hybrid Stack)

1. Configure root `.env.local` (from `.env.example`) and `socket-server/.env` (from `socket-server/.env.example`):
   ```bash
   cp .env.example .env.local
   cp socket-server/.env.example socket-server/.env
   ```
2. Install dependencies for both services:
   ```bash
   npm install
   npm --prefix socket-server install
   ```
3. Run both servers together:
   ```bash
   npm run dev:hybrid
   ```
   Or in two terminals:
   ```bash
   # Terminal 1 (Socket.IO on :4000)
   npm run dev:socket

   # Terminal 2 (Next.js on :3000)
   npm run dev
   ```
4. Verify checks & builds:
   ```bash
   npm run typecheck
   npm run lint
   npx tsx scripts/verify.ts
   npm run build
   npm run build:socket
   ```

---

## Production Deployment (Vercel + Render Free Tier)

### 1. Deploy `socket-server/` to Render
- Create a **Web Service** on Render connected to this repository (or use `render.yaml`).
- Set **Root Directory** to `socket-server`.
- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start`
- **Health Check Path:** `/health`
- Set Environment Variables on Render:
  - `MONGODB_URI`: your MongoDB Atlas URI
  - `ALLOWED_ORIGINS`: comma-separated frontend origins, e.g. `https://meetomania.vercel.app,http://localhost:3000`
  - `SOCKET_INTERNAL_SECRET`: shared secret matching Vercel

### 2. Deploy Root Next.js App to Vercel
- Import the repository root on Vercel (`Next.js` preset, standard `next build`).
- Set Environment Variables on Vercel:
  - `MONGODB_URI`: same MongoDB Atlas URI
  - `NEXTAUTH_URL`: your Vercel URL (e.g. `https://meetomania.vercel.app`)
  - `NEXTAUTH_SECRET`: strong 32+ char secret
  - `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`
  - `GEMINI_API_KEY`: server-side Gemini key
  - `NEXT_PUBLIC_SOCKET_URL`: your Render service URL (e.g. `https://meet-o-mania-socket.onrender.com`)
  - `SOCKET_SERVER_URL`: same Render URL
  - `SOCKET_INTERNAL_SECRET`: matching secret from Render
- Add `https://<your-vercel-domain>/api/auth/callback/google` to Authorized Redirect URIs in Google Cloud Console.
