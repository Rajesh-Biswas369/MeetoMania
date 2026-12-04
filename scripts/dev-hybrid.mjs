import { spawn } from "node:child_process";

const isWindows = process.platform === "win32";
const npmCmd = isWindows ? "npm.cmd" : "npm";

function launch(name, args) {
  const child = spawn(npmCmd, args, {
    stdio: "inherit",
    shell: isWindows,
  });
  child.on("exit", (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  return child;
}

console.log("> Starting Meet-O-Mania Hybrid Dev (Next.js :3000 + Socket.IO :4000)...");
const socketProc = launch("socket-server", ["--prefix", "socket-server", "run", "dev"]);
const webProc = launch("next-app", ["run", "dev"]);

function shutdown() {
  socketProc.kill("SIGTERM");
  webProc.kill("SIGTERM");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
