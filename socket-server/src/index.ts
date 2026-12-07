import { createServer, type IncomingMessage, type ServerResponse } from "http";
import path from "path";
import dotenv from "dotenv";
import { Server } from "socket.io";
import { connectDB } from "./lib/mongodb";
import { normalizeMateId } from "./lib/mateId";
import { registerInviteHandlers } from "./socket/invites";
import { buildRoomPresence, registerSignalingHandlers } from "./socket/signaling";
import { registerTimerHandlers } from "./socket/timers";
import { registerWhiteboardHandlers } from "./socket/whiteboard";

// Load local env files if present (without overriding Render / host environment variables)
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const PORT = Number(process.env.PORT) || 4000;
const HOST = "0.0.0.0";

function parseAllowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGINS?.trim();
  if (!raw) {
    return ["http://localhost:3000", "http://127.0.0.1:3000"];
  }
  return raw
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

const allowedOrigins = parseAllowedOrigins();

function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true; // Health checks, curl, server-to-server requests
  const normalized = origin.trim().replace(/\/+$/, "");
  if (allowedOrigins.includes("*")) return true;
  return allowedOrigins.includes(normalized);
}

function applyCorsHeaders(req: IncomingMessage, res: ServerResponse): void {
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,x-internal-secret");
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on("data", (chunk: Buffer) => {
      total += chunk.length;
      if (total > 64 * 1024) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

let ioRef: Server | null = null;

const httpServer = createServer(async (req, res) => {
  applyCorsHeaders(req, res);

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  const reqPath = (req.url || "/").split("?")[0];

  if (req.method === "GET" && (reqPath === "/health" || reqPath === "/")) {
    sendJson(res, 200, {
      status: "ok",
      uptime: process.uptime(),
    });
    return;
  }

  const presenceMatch = reqPath.match(/^\/rooms\/([^/]+)\/presence$/);
  if (req.method === "GET" && presenceMatch) {
    const code = decodeURIComponent(presenceMatch[1] || "").trim().toLowerCase();
    sendJson(res, 200, buildRoomPresence(code));
    return;
  }

  // Server-to-server hook called by Next.js /api/invites on Vercel to deliver real-time invites
  if (req.method === "POST" && reqPath === "/internal/invite-emit") {
    const expectedSecret = process.env.SOCKET_INTERNAL_SECRET?.trim();
    if (expectedSecret) {
      const provided = req.headers["x-internal-secret"];
      if (provided !== expectedSecret) {
        sendJson(res, 401, { error: "Unauthorized" });
        return;
      }
    }

    try {
      const body = await readJsonBody(req);
      const rawMateId = typeof body.toMateId === "string" ? body.toMateId : "";
      const toMateId = normalizeMateId(rawMateId);
      if (!toMateId || !body.invite) {
        sendJson(res, 400, { error: "Missing toMateId or invite payload" });
        return;
      }
      ioRef?.to(`user:${toMateId}`).emit("invite:received", body.invite);
      sendJson(res, 200, { ok: true });
    } catch {
      sendJson(res, 400, { error: "Invalid JSON payload" });
    }
    return;
  }

  sendJson(res, 404, { error: "Not found" });
});

const io = new Server(httpServer, {
  path: "/socket.io",
  cors: {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS origin blocked: ${origin || "unknown"}`), false);
      }
    },
    methods: ["GET", "POST"],
    credentials: true,
  },
  maxHttpBufferSize: 2e6,
});

ioRef = io;

io.on("connection", (socket) => {
  registerInviteHandlers(io, socket);
  registerSignalingHandlers(io, socket);
  registerTimerHandlers(io, socket);
  registerWhiteboardHandlers(io, socket);
});

async function bootstrap(): Promise<void> {
  if (process.env.MONGODB_URI?.trim()) {
    try {
      await connectDB();
      console.log("[Meet-O-Mania Socket] Connected to MongoDB.");
    } catch (err) {
      console.warn(
        "[Meet-O-Mania Socket] MongoDB unavailable at boot (continuing with in-memory fallback):",
        err instanceof Error ? err.message : err
      );
    }
  } else {
    console.warn(
      "[Meet-O-Mania Socket] MONGODB_URI not set; running with in-memory room state only."
    );
  }

  httpServer.listen(PORT, HOST, () => {
    console.log(
      `> Meet-O-Mania Socket.IO server listening on http://${HOST}:${PORT}`
    );
    console.log(`> Allowed CORS origins: ${allowedOrigins.join(", ")}`);
  });
}

void bootstrap();
