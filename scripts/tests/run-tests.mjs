import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

import {
  TEST_RESULT_DIR_ENV,
  resolveTestResultDirectory,
} from "../tests/test-result-config.mjs";

const section = process.argv[2] ?? "all";
const test = process.argv[3] ?? "all";

const SERVER_STARTUP_TIMEOUT_MS = 30_000;
const TEST_EXECUTION_TIMEOUT_MS = 300_000;
const PROCESS_SHUTDOWN_TIMEOUT_MS = 3_000;
const PROCESS_FORCE_SHUTDOWN_TIMEOUT_MS = 2_000;
const REQUEST_TIMEOUT_MS = 2_000;

const NODE_MODULES = new URL("../../node_modules/", import.meta.url);
const TYPESCRIPT_CLI = new URL("typescript/bin/tsc", NODE_MODULES);
const TSX_CLI = new URL("tsx/dist/cli.mjs", NODE_MODULES);
const TYPESCRIPT_CLI_PATH = fileURLToPath(TYPESCRIPT_CLI);
const TSX_CLI_PATH = fileURLToPath(TSX_CLI);

const abortController = new AbortController();
const backgroundProcesses = new Set();

let interruptedSignal;
let activeBrowser;
let cleanupPromise;

console.log(`Running automated headless browser tests: ${section} / ${test}`);

function handleSignal(signal) {
  if (interruptedSignal) return;

  interruptedSignal = signal;
  console.warn(`\nReceived ${signal}. Stopping the test pipeline...`);
  abortController.abort(new Error(`Test pipeline interrupted by ${signal}.`));
  void cleanupResources();
}

function assertNotInterrupted() {
  if (interruptedSignal) {
    throw new Error(`Test pipeline interrupted by ${interruptedSignal}.`);
  }
}

process.on("SIGINT", handleSignal);
process.on("SIGTERM", handleSignal);

function spawnNode(args, options = {}) {
  const child = spawn(process.execPath, args, {
    ...options,
    env: options.env ?? process.env,
    windowsHide: true,
  });

  backgroundProcesses.add(child);

  child.on("error", (error) => {
    child.spawnError = error;
  });

  child.once("close", () => {
    backgroundProcesses.delete(child);
  });

  return child;
}

function runNodeScript(args, env = process.env) {
  return new Promise((resolve, reject) => {
    const child = spawnNode(args, {
      stdio: "inherit",
      env,
    });

    let settled = false;

    child.once("error", (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });

    child.once("close", (code, signal) => {
      if (settled) return;
      settled = true;

      if (code === 0) {
        resolve();
        return;
      }

      reject(
        new Error(
          `${process.execPath} ${args.join(" ")} failed ` +
            `(exit code: ${code ?? "unknown"}, signal: ${signal ?? "none"}).`,
        ),
      );
    });
  });
}

function startBackgroundProcess(args, name, env = process.env) {
  const child = spawnNode(args, {
    stdio: ["ignore", "pipe", "pipe"],
    env,
  });

  child.name = name;
  child.stdout?.pipe(process.stdout);
  child.stderr?.pipe(process.stderr);

  return child;
}

function waitForChildClose(child, timeoutMs) {
  if (child.exitCode !== null || child.signalCode !== null) {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    let settled = false;

    const finish = (closed) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.off("close", onClose);
      resolve(closed);
    };

    const onClose = () => finish(true);
    const timer = setTimeout(() => finish(false), timeoutMs);
    child.once("close", onClose);

    // Close may occur between the initial check and listener registration.
    if (child.exitCode !== null || child.signalCode !== null) finish(true);
  });
}

async function terminateProcess(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;

  // Ask Node-based servers to run their SIGINT shutdown handlers first.
  // On Windows, the test runner's console Ctrl+C is also delivered to
  // processes in the same console. This explicit signal covers normal exit.
  try {
    child.kill("SIGINT");
  } catch {
    // Continue to the bounded force-termination fallback.
  }

  if (await waitForChildClose(child, PROCESS_SHUTDOWN_TIMEOUT_MS)) return;

  try {
    child.kill("SIGTERM");
  } catch {
    // The process may have exited while cleanup was running.
  }

  if (await waitForChildClose(child, PROCESS_FORCE_SHUTDOWN_TIMEOUT_MS)) return;

  try {
    child.kill("SIGKILL");
  } catch {
    // The process may already be gone.
  }

  await waitForChildClose(child, PROCESS_FORCE_SHUTDOWN_TIMEOUT_MS);
}

function terminateBackgroundProcesses() {
  return Promise.all(
    [...backgroundProcesses].map((child) => terminateProcess(child)),
  );
}

async function cleanupResources() {
  if (cleanupPromise) return cleanupPromise;

  cleanupPromise = (async () => {
    // Closing Playwright first terminates Chromium and its browser subprocesses.
    if (activeBrowser) {
      const browser = activeBrowser;
      activeBrowser = undefined;
      await browser.close().catch((error) => {
        console.error("[TEST RUNNER] Browser shutdown error:", error.message);
      });
    }

    await terminateBackgroundProcesses();
  })().finally(() => {
    // Allow a later cleanup pass if an async startup operation completed
    // after an earlier SIGINT cleanup pass had already finished.
    cleanupPromise = undefined;
  });

  return cleanupPromise;
}

function createRequestSignal() {
  // Keep individual health/status requests bounded. The parent interruption
  // flag is checked immediately after a request fails or returns.
  return AbortSignal.timeout(REQUEST_TIMEOUT_MS);
}

async function waitForUrl(url, child, timeoutMs) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    assertNotInterrupted();

    if (child.spawnError) {
      throw new Error(
        `Unable to start ${child.name}: ${child.spawnError.message}`,
        { cause: child.spawnError },
      );
    }

    if (child.exitCode !== null || child.signalCode !== null) {
      const portHint =
        child.name === "file server"
          ? "Port 4000 may already be occupied."
          : "Port 3000 may already be occupied.";

      throw new Error(
        `${child.name} exited before becoming ready ` +
          `(code: ${child.exitCode}, signal: ${child.signalCode}). ${portHint} ` +
          "The existing process was not terminated.",
      );
    }

    try {
      const response = await fetch(url, {
        signal: createRequestSignal(),
      });

      if (response.ok) return;
    } catch (error) {
      if (abortController.signal.aborted) assertNotInterrupted();
      // A timeout or connection refusal is expected while the server starts.
    }

    await delay(250, undefined, { signal: abortController.signal });
  }

  throw new Error(`Timed out after ${timeoutMs}ms waiting for ${child.name} at ${url}.`);
}

async function waitForTestCompletion(fileServer, liveServer) {
  const url = "http://127.0.0.1:4000/test-status";
  const deadline = Date.now() + TEST_EXECUTION_TIMEOUT_MS;

  while (Date.now() < deadline) {
    assertNotInterrupted();

    for (const child of [fileServer, liveServer]) {
      if (child.spawnError) {
        throw new Error(`Process error in ${child.name}: ${child.spawnError.message}`);
      }

      if (child.exitCode !== null || child.signalCode !== null) {
        throw new Error(
          `${child.name} exited during browser tests ` +
            `(code: ${child.exitCode}, signal: ${child.signalCode}).`,
        );
      }
    }

    try {
      const response = await fetch(url, {
        signal: createRequestSignal(),
      });

      if (response.ok) {
        const status = await response.json();

        if (status.completed === true) {
          if (status.success !== true) {
            throw new Error(
              `Browser test runner reported failure: ${
                status.error ?? "No error details supplied."
              }`,
            );
          }

          return status;
        }
      }
    } catch (error) {
      if (abortController.signal.aborted) assertNotInterrupted();

      if (
        error instanceof Error &&
        error.message.startsWith("Browser test runner reported failure:")
      ) {
        throw error;
      }
      // Ignore transient connection errors and request timeouts.
    }

    await delay(250, undefined, { signal: abortController.signal });
  }

  throw new Error(
    `Timed out after ${TEST_EXECUTION_TIMEOUT_MS}ms waiting for browser test completion.`,
  );
}

async function main() {
  const suiteStartMs = performance.now();
  const resultDir = resolveTestResultDirectory();
  const testEnv = {
    ...process.env,
    [TEST_RESULT_DIR_ENV]: resultDir,
  };

  let browser;

  try {
    // Compile the browser tests without starting an npm shell process.
    await runNodeScript(
      [TYPESCRIPT_CLI_PATH, "--project", "tests/tsconfig.json"],
      testEnv,
    );

    assertNotInterrupted();
    await mkdir(resultDir, { recursive: true });

    // Remove previous result JSON files so this report represents only this run.
    // The clean script preserves reports and unrelated files.
    await runNodeScript(
      [
        TSX_CLI_PATH,
        "scripts/tests/clean-test-results.ts",
        "--dir",
        resultDir,
      ],
      testEnv,
    );

    assertNotInterrupted();

    // Start the actual Node processes directly. No npm.cmd / shell wrapper is
    // introduced, so each ChildProcess represents the server that must stop.
    const fileServer = startBackgroundProcess(
      [TSX_CLI_PATH, "tests/testingTool/file-server.ts"],
      "file server",
      testEnv,
    );

    const liveServer = startBackgroundProcess(
      ["scripts/utils/dev-server.mjs"],
      "static server",
      testEnv,
    );

    await Promise.all([
      waitForUrl(
        "http://127.0.0.1:4000/test-status",
        fileServer,
        SERVER_STARTUP_TIMEOUT_MS,
      ),
      waitForUrl(
        "http://127.0.0.1:3000/index.html",
        liveServer,
        SERVER_STARTUP_TIMEOUT_MS,
      ),
    ]);

    assertNotInterrupted();

    browser = await chromium.launch({ headless: true });
    activeBrowser = browser;
    assertNotInterrupted();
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
      "http://127.0.0.1:3000/index.html" +
      `?section=${encodeURIComponent(section)}` +
      `&test=${encodeURIComponent(test)}`;

    console.log(`Navigating to: ${testUrl}`);
    const browserStartMs = performance.now();

    await page.goto(testUrl, {
      waitUntil: "domcontentloaded",
      timeout: SERVER_STARTUP_TIMEOUT_MS,
    });

    console.log("Waiting for browser tests to complete...");
    await waitForTestCompletion(fileServer, liveServer);

    const browserDurationMs = performance.now() - browserStartMs;

    if (pageErrors.length > 0) {
      throw new Error(
        `Browser-side uncaught exception(s):\n${pageErrors.join("\n")}`,
      );
    }

    console.log(
      `Browser tests completed in ${(browserDurationMs / 1000).toFixed(2)}s.`,
    );

    // Run the verifier as an actual pipeline stage. A failed threshold or
    // malformed/missing result file therefore fails `npm test`.
    console.log("Running test-result verification...");
    await runNodeScript(
      [
        TSX_CLI_PATH,
        "scripts/tests/verify-tests.ts",
        "--dir",
        resultDir,
      ],
      testEnv,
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

    process.exitCode = interruptedSignal === "SIGINT" ? 130 :
      interruptedSignal === "SIGTERM" ? 143 : 1;
  } finally {
    // The same idempotent cleanup path is used for success, failure, SIGINT,
    // and SIGTERM. Do not exit until every process started by this runner closes.
    await cleanupResources();

    process.off("SIGINT", handleSignal);
    process.off("SIGTERM", handleSignal);
  }
}

void main();
