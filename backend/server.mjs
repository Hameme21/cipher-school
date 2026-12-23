import { createSshLookup } from "./ssh-lookup.mjs";
import http from "node:http";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { resolve, extname, sep, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { api } from "./api.mjs";
const base = resolve(dirname(fileURLToPath(import.meta.url)), ".."),
  root = resolve(base, "public"),
  data = process.env.CIPHER_DATA_DIR || resolve(base, ".data");
mkdirSync(data, { recursive: true });
const sqlite = new DatabaseSync(resolve(data, "campus.sqlite"));
sqlite.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;");
if (
  !sqlite
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='users'",
    )
    .get()
) {
  sqlite.exec(
    "BEGIN;" +
      readFileSync(resolve(base, "drizzle/0000_campus.sql"), "utf8") +
      "COMMIT;",
  );
}
if (
  !sqlite
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='service_requests'",
    )
    .get()
) {
  sqlite.exec(
    "BEGIN;" +
      readFileSync(resolve(base, "drizzle/0001_public_services.sql"), "utf8") +
      "COMMIT;",
  );
}
if (
  !sqlite
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='quiz_attempts'",
    )
    .get()
) {
  sqlite.exec(
    "BEGIN;" +
      readFileSync(resolve(base, "drizzle/0002_quiz_attempts.sql"), "utf8") +
      "COMMIT;",
  );
}
const db = {
  prepare(query) {
    const stmt = sqlite.prepare(query);
    return {
      bind(...args) {
        return {
          first: () => stmt.get(...args) ?? null,
          run: () => stmt.run(...args),
          all: () => ({ results: stmt.all(...args) }),
        };
      },
    };
  },
};
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};
const lookup = process.env.CIPHER_SSH_HOST
  ? createSshLookup(process.env.CIPHER_SSH_HOST)
  : undefined;
const port = Number(process.env.PORT || 3000);
const hostAddr =
  process.env.HOST || (process.env.RENDER ? "0.0.0.0" : "127.0.0.1");
const allowedOrigins = (process.env.FRONTEND_ORIGIN || "")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean)
  .flatMap((item) => {
    try {
      const parsed = new URL(item);
      return ["http:", "https:"].includes(parsed.protocol)
        ? [parsed.origin]
        : [];
    } catch {
      return [];
    }
  });
http
  .createServer(async (req, res) => {
    try {
      const trustProxy =
        process.env.CIPHER_TRUST_PROXY === "1" ||
        (Boolean(process.env.RENDER) && process.env.CIPHER_TRUST_PROXY !== "0");
      const proto =
        ((trustProxy && req.headers["x-forwarded-proto"]) || "http")
          .split(",")[0]
          .trim() === "https"
          ? "https"
          : "http";
      const host = (
        (trustProxy && req.headers["x-forwarded-host"]) ||
        req.headers.host ||
        "localhost:" + port
      )
        .split(",")[0]
        .trim();
      const url = new URL(req.url, proto + "://" + host);
      const clientIp = trustProxy
        ? String(
            req.headers["cf-connecting-ip"] ||
              String(req.headers["x-forwarded-for"] || "").split(",")[0] ||
              req.socket.remoteAddress ||
              "",
          ).trim()
        : req.socket.remoteAddress;
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("X-Frame-Options", "DENY");
      res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
      res.setHeader(
        "Permissions-Policy",
        "camera=(), microphone=(), geolocation=()",
      );
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
      );
      if (proto === "https") {
        res.setHeader(
          "Strict-Transport-Security",
          "max-age=31536000; includeSubDomains",
        );
      }
      if (url.pathname.startsWith("/api/")) {
        let raw = "";
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 10000) {
            res.writeHead(413).end();
            return;
          }
        }
        const request = new Request(url, {
          method: req.method,
          headers: req.headers,
          body: ["GET", "HEAD", "OPTIONS"].includes(req.method)
            ? undefined
            : raw,
        });
        const result = await api(request, db, clientIp, lookup, {
          allowedOrigins,
        });
        const headers = {};
        for (const [k, v] of result.headers) {
          if (k.toLowerCase() !== "set-cookie") headers[k] = v;
        }
        const setCookies =
          typeof result.headers.getSetCookie === "function"
            ? result.headers.getSetCookie()
            : [];
        if (setCookies.length) headers["Set-Cookie"] = setCookies;
        res.writeHead(result.status, headers);
        res.end(await result.text());
        return;
      }
      if (!["GET", "HEAD"].includes(req.method)) {
        res.writeHead(405).end();
        return;
      }
      const pathname = decodeURIComponent(url.pathname),
        path = resolve(
          root,
          "." + (pathname === "/" ? "/index.html" : pathname),
        );
      if (
        !path.startsWith(root + sep) ||
        !existsSync(path) ||
        !types[extname(path)]
      ) {
        res.writeHead(404).end("Page not found");
        return;
      }
      const body = readFileSync(path);
      res.writeHead(200, { "Content-Type": types[extname(path)] });
      res.end(req.method === "HEAD" ? undefined : body);
    } catch {
      res.writeHead(500).end("Request could not be completed.");
    }
  })
  .listen(port, hostAddr, () =>
    console.log("CipherSchool: http://" + hostAddr + ":" + port),
  );
