import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import kill from "tree-kill";

import {
  DEFAULT_TEST_RESULT_DIRECTORY,
  TEST_RESULT_DIR_ENV,
  resolveTestResultDirectory,
} from "../tests/test-result-config.mjs";

const section = process.argv[2] ?? "all";
const test = process.argv[3] ?? "all";

const SERVER_STARTUP_TIMEOUT_MS = 30_000;
const TEST_EXECUTION_TIMEOUT_MS = 300_000;

console.log(`Running automated headless browser tests: ${section} / ${test}`);

function runCommand(command, args, env = process.env) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: "inherit",
      shell: process.platform === "win32",
      env,
    });

    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(
            `${command} ${args.join(" ")} failed ` +
              `(exit code: ${code ?? "unknown"}, signal: ${signal ?? "none"}).`,
          ),
        );
      }
    });
  });
}

function startBackgroundProcess(command, args, env = process.env) {
  const child = spawn(command, args, {
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32",
    env,
  });

  child.stdout?.pipe(process.stdout);
  child.stderr?.pipe(process.stderr);
  return child;
}

function terminateProcessTree(child) {
  return new Promise((resolve) => {
    if (!child?.pid || child.exitCode !== null || child.signalCode !== null) {
      resolve();
      return;
    }

    kill(child.pid, "SIGTERM", () => resolve());
  });
}

async function waitForUrl(url, child, name, timeoutMs) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(
        `${name} exited prematurely (code: ${child.exitCode}, signal: ${child.signalCode}).`,
      );
    }

    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // Server is not ready yet.
    }

    await delay(250);
  }

  throw new Error(
    `Timed out after ${timeoutMs}ms waiting for ${name} at ${url}.`,
  );
}

async function waitForTestCompletion(fileServer, liveServer, timeoutMs) {
  const url = "http://127.0.0.1:4000/test-status";
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    if (fileServer.exitCode !== null || fileServer.signalCode !== null) {
      throw new Error(
        `File server exited prematurely (code: ${fileServer.exitCode}, signal: ${fileServer.signalCode}).`,
      );
    }
    if (liveServer.exitCode !== null || liveServer.signalCode !== null) {
      throw new Error(
        `Static server exited prematurely (code: ${liveServer.exitCode}, signal: ${liveServer.signalCode}).`,
      );
    }

    try {
      const response = await fetch(url);
      if (response.ok) {
        const status = await response.json();

        if (status.completed === true) {
          if (status.success === false) {
            throw new Error(
              `Browser test runner reported failure: ${status.error ?? "No error details supplied."}`,
            );
          }
          return status;
        }
      }
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.startsWith("Browser test runner reported failure:")
      ) {
        throw error;
      }
      // Ignore transient connection errors.
    }

    await delay(250);
  }

  throw new Error(
    `Timed out after ${timeoutMs}ms waiting for browser test completion.`,
  );
}

async function main() {
  const suiteStartMs = performance.now();
  const resultDir = resolveTestResultDirectory();
  const testEnv = {
    ...process.env,
    [TEST_RESULT_DIR_ENV]: resultDir,
  };

  let fileServer;
  let liveServer;
  let browser;

  try {
    await runCommand("npm", ["run", "test:build"]);
    await mkdir(resultDir, { recursive: true });

    // Remove previous result JSON files so this report represents only this run.
    // The clean script preserves reports and unrelated files.
    await runCommand(
      "npm",
      ["run", "test:clean", "--", "--dir", resultDir],
      testEnv,
    );

    fileServer = startBackgroundProcess("npm", ["run", "test:server"], testEnv);
    liveServer = startBackgroundProcess("npm", ["run", "live"], testEnv);

    await Promise.all([
      waitForUrl(
        "http://127.0.0.1:4000/test-status",
        fileServer,
        "file-server",
        SERVER_STARTUP_TIMEOUT_MS,
      ),
      waitForUrl(
        "http://127.0.0.1:3000/index.html",
        liveServer,
        "live-server",
        SERVER_STARTUP_TIMEOUT_MS,
      ),
    ]);

    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    const pageErrors = [];
    page.on("pageerror", (error) => {
      pageErrors.push(error.message || String(error));
    });
    page.on("crash", () => {
      pageErrors.push("Browser page crashed during test execution.");
    });

    const testUrl =
      `http://127.0.0.1:3000/index.html` +
      `?section=${encodeURIComponent(section)}` +
      `&test=${encodeURIComponent(test)}`;

    console.log(`Navigating to: ${testUrl}`);
    const browserStartMs = performance.now();

    await page.goto(testUrl, {
      waitUntil: "domcontentloaded",
      timeout: SERVER_STARTUP_TIMEOUT_MS,
    });

    console.log("Waiting for browser tests to complete...");
    await waitForTestCompletion(
      fileServer,
      liveServer,
      TEST_EXECUTION_TIMEOUT_MS,
    );

    const browserDurationMs = performance.now() - browserStartMs;

    if (pageErrors.length > 0) {
      throw new Error(
        `Browser-side uncaught exception(s):\n${pageErrors.join("\n")}`,
      );
    }

    console.log(
      `Browser tests completed in ${(browserDurationMs / 1000).toFixed(2)}s. ` +
        "Running result verification...",
    );

    const totalDurationMs = performance.now() - suiteStartMs;

    console.log(`Results retained at: ${resultDir}`);
    console.log(
      `Timing summary: browser=${(browserDurationMs / 1000).toFixed(2)}s, ` +
        `total=${(totalDurationMs / 1000).toFixed(2)}s`,
    );
    console.log("Automated browser test pipeline completed successfully.");
  } catch (error) {
    console.error("");
    console.error("Automated browser test pipeline failed.");
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }

    await Promise.all([
      terminateProcessTree(fileServer),
      terminateProcessTree(liveServer),
    ]);
  }
}

void main();
