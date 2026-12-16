
import { watch } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import http from "node:http";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const host = "127.0.0.1";
const port = Number(process.env.PORT ?? 3000);
const watchDir = resolve(rootDir, "dist");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".cjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".map": "application/json; charset=utf-8",
  ".ts": "text/plain; charset=utf-8",
};

const RELOAD_SNIPPET =
  "<script>new EventSource('/__livereload').onmessage=()=>{location.reload()};</script>";

const clients = new Set();

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url ?? "/", `http://${host}:${port}`);

  // ---------------------------------------------------------------------------
  // Health check
  // ---------------------------------------------------------------------------

  if (reqUrl.pathname === "/__health") {
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });

    res.end(JSON.stringify({ status: "ready" }));
    return;
  }

  // ---------------------------------------------------------------------------
  // Live reload connection
  // ---------------------------------------------------------------------------

  if (reqUrl.pathname === "/__livereload") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });

    res.write("\n");
    clients.add(res);

    req.on("close", () => clients.delete(res));
    return;
  }

  // ---------------------------------------------------------------------------
  // Static file serving
  // ---------------------------------------------------------------------------

  let relPath;

  try {
    relPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, "");
  } catch {
    res.writeHead(400);
    res.end("Invalid URL");
    return;
  }

  if (!relPath) relPath = "index.html";

  const filePath = resolve(rootDir, relPath);

  // Ensure the requested file remains inside the project root.
  if (
    filePath !== rootDir &&
    !filePath.startsWith(`${rootDir}${process.platform === "win32" ? "\\" : "/"}`)
  ) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  try {
    let resolvedFile = filePath;
    const info = await stat(resolvedFile);

    if (info.isDirectory()) {
      resolvedFile = join(resolvedFile, "index.html");
    }

    const ext = extname(resolvedFile).toLowerCase();
    const contentType =
      MIME_TYPES[ext] ?? "application/octet-stream";

    let body = await readFile(resolvedFile);

    if (ext === ".html") {
      const html = body.toString("utf8");

      body = Buffer.from(
        html.includes("</body>")
          ? html.replace("</body>", `${RELOAD_SNIPPET}</body>`)
          : `${html}${RELOAD_SNIPPET}`,
        "utf8",
      );
    }

    res.writeHead(200, {
      "Content-Type": contentType,
    });

    res.end(body);
  } catch {
    res.writeHead(404);
    res.end("Not Found");
  }
});

// -----------------------------------------------------------------------------
// File watching and browser live reload
// -----------------------------------------------------------------------------

let reloadTimer;
let watcher;

try {
  watcher = watch(
    watchDir,
    { recursive: true },
    (_event, filename) => {
      if (filename && filename.includes("node_modules")) return;

      clearTimeout(reloadTimer);

      reloadTimer = setTimeout(() => {
        for (const client of clients) {
          if (!client.destroyed) {
            client.write("data: reload\n\n");
          }
        }
      }, 100);
    },
  );
} catch (error) {
  if (error.code !== "ENOENT") {
    console.error("[DEV SERVER] File watcher error:", error.message);
  }

  // dist/ may not exist before the first build.
}

// -----------------------------------------------------------------------------
// Server startup
// -----------------------------------------------------------------------------

server.on("error", (error) => {
  console.error("\n[DEV SERVER] STARTUP FAILED");
  console.error(`Reason: ${error.message}`);
  console.error("");

  process.exitCode = 1;
});

server.listen(port, host, () => {
  const address = server.address();

  if (!address || typeof address === "string") {
    console.error("[DEV SERVER] Unable to determine listening address.");
    return;
  }

  process.stderr.write(
    [
      "",
      "========== DEVELOPMENT SERVER ==========",
      "Status : RUNNING",
      `URL    : http://${host}:${address.port}`,
      `Root   : ${rootDir}`,
      `Watch  : ${watchDir}`,
      "Health : http://${host}:${address.port}/__health",
      "========================================",
      "",
    ].join("\n"),
  );
});

// -----------------------------------------------------------------------------
// Graceful shutdown
// -----------------------------------------------------------------------------

let shuttingDown = false;

function shutdown() {
  if (shuttingDown) return;

  shuttingDown = true;

  clearTimeout(reloadTimer);
  watcher?.close();

  for (const client of clients) {
    client.end();
  }

  server.close(() => {
    process.exit(0);
  });

  setTimeout(() => {
    process.exit(0);
  }, 2000).unref();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
