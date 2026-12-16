
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const host = "127.0.0.1";
const port = Number(process.env.PORT ?? 3000);
const healthUrl = `http://${host}:${port}/__health`;
const startupTimeout = 15000;

const npmCli = process.env.npm_execpath;

if (!npmCli) {
  throw new Error("Unable to locate npm CLI. Run this script through npm.");
}

const processes = new Map();
let shuttingDown = false;

function startProcess(name, args) {
  const child = spawn(process.execPath, [npmCli, ...args], {
    cwd: rootDir,
    env: process.env,
    stdio: "inherit",
  });

  processes.set(name, child);

  child.on("error", (error) => {
    console.error(`[${name}] Failed to start: ${error.message}`);
    shutdown(1);
  });

  return child;
}

async function waitForServer(child) {
  const startTime = Date.now();

  while (Date.now() - startTime < startupTimeout) {
    if (child.exitCode !== null) {
      throw new Error("Development server exited before becoming ready.");
    }

    try {
      const response = await fetch(healthUrl, {
        signal: AbortSignal.timeout(1000),
      });

      if (response.ok) {
        await response.body?.cancel();
        return;
      }

      await response.body?.cancel();
    } catch {
      // Server is not ready yet. Retry.
    }

    await delay(200);
  }

  throw new Error(
    `Development server did not become ready within ${startupTimeout}ms.`,
  );
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log("\n[TESTING] Stopping testing processes...");

  for (const child of processes.values()) {
    if (child.exitCode === null && !child.killed) {
      child.kill("SIGTERM");
    }
  }

  process.exitCode = exitCode;
}

async function main() {
  console.log("[TESTING] Starting development server...");

  const liveServer = startProcess("live", ["run", "live"]);

  console.log("[TESTING] Waiting for development server readiness...");

  await waitForServer(liveServer);

  console.log("");
  console.log("========== TESTING ENVIRONMENT ==========");
  console.log(`Development server : http://${host}:${port}`);
  console.log("Development status: READY");
  console.log("Test server       : Starting");
  console.log("Test watcher      : Starting");
  console.log("=========================================");
  console.log("");

  const testServer = startProcess("test:server", [
    "run",
    "test:server",
  ]);

  const testWatcher = startProcess("test:watch", [
    "run",
    "test:watch",
  ]);

  const monitored = [testServer, testWatcher];

  await Promise.race(
    monitored.map(
      (child) =>
        new Promise((resolveExit) => {
          child.once("close", (code, signal) => {
            resolveExit({ code, signal });
          });
        }),
    ),
  );

  if (!shuttingDown) {
    shutdown(1);
  }
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

main().catch((error) => {
  console.error(`\n[TESTING] ${error.message}`);
  shutdown(1);
});
