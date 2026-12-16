import { watch } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import http from "node:http";
import { dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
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
const sockets = new Set();

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url ?? "/", `http://${host}:${port}`);

  if (reqUrl.pathname === "/__health") {
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify({ status: "ready" }));
    return;
  }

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

  let relativePath;

  try {
    relativePath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, "");
  } catch {
    res.writeHead(400);
    res.end("Invalid URL");
    return;
  }

  if (!relativePath) relativePath = "index.html";

  const filePath = resolve(rootDir, relativePath);
  const pathFromRoot = relative(rootDir, filePath);

  if (
    pathFromRoot === ".." ||
    pathFromRoot.startsWith(`..${process.platform === "win32" ? "\\" : "/"}`) ||
    isAbsolute(pathFromRoot)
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

    const extension = extname(resolvedFile).toLowerCase();
    const contentType = MIME_TYPES[extension] ?? "application/octet-stream";
    let body = await readFile(resolvedFile);

    if (extension === ".html") {
      const html = body.toString("utf8");
      body = Buffer.from(
        html.includes("</body>")
          ? html.replace("</body>", `${RELOAD_SNIPPET}</body>`)
          : `${html}${RELOAD_SNIPPET}`,
        "utf8",
      );
    }

    res.writeHead(200, { "Content-Type": contentType });
    res.end(body);
  } catch {
    if (!res.headersSent) {
      res.writeHead(404);
      res.end("Not Found");
    } else {
      res.destroy();
    }
  }
});

server.on("connection", (socket) => {
  sockets.add(socket);
  socket.once("close", () => sockets.delete(socket));
});

let reloadTimer;
let watcher;
let shuttingDown = false;
let shutdownTimer;

function closeResources() {
  clearTimeout(reloadTimer);
  watcher?.close();
  watcher = undefined;

  for (const client of clients) {
    client.end();
  }
  clients.clear();
}

function shutdown(signal, exitCode = 0) {
  if (shuttingDown) return;

  shuttingDown = true;
  process.exitCode = exitCode;
  console.log(`[DEV SERVER] Received ${signal}. Shutting down...`);

  closeResources();

  if (!server.listening) return;

  server.close((error) => {
    clearTimeout(shutdownTimer);

    if (error) {
      console.error("[DEV SERVER] Shutdown error:", error.message);
      process.exitCode = 1;
    } else {
      console.log("[DEV SERVER] Shutdown complete.");
    }
  });

  shutdownTimer = setTimeout(() => {
    // The server is local development infrastructure. At shutdown, any
    // remaining keep-alive or SSE connections must not leave an orphan process.
    server.closeAllConnections();
    for (const socket of sockets) socket.destroy();
  }, 2_000);

  shutdownTimer.unref();
}

server.on("error", (error) => {
  console.error("\n[DEV SERVER] STARTUP / SERVER ERROR");
  console.error(`Reason: ${error.message}`);

  if (error.code === "EADDRINUSE") {
    console.error(`Port ${port} is already in use. No existing process was terminated.`);
  }

  shutdown("server error", 1);
});

try {
  watcher = watch(
    watchDir,
    { recursive: true },
    (_event, filename) => {
      if (filename && filename.includes("node_modules")) return;

      clearTimeout(reloadTimer);
      reloadTimer = setTimeout(() => {
        for (const client of clients) {
          if (!client.destroyed) client.write("data: reload\n\n");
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

server.listen(port, host, () => {
  const address = server.address();

  if (!address || typeof address === "string") {
    console.error("[DEV SERVER] Unable to determine listening address.");
    shutdown("invalid server address", 1);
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
      `Health : http://${host}:${address.port}/__health`,
      "========================================",
      "",
    ].join("\n"),
  );
});

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
