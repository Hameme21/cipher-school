import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { api } from "../backend/api.mjs";
import { lessons } from "../public/lab.js";
import { modules } from "../public/curriculum.js";
import { simulations } from "../public/js/simulations/index.js";
import { createSandboxShell } from "../public/sandbox-shell.js";
import { proxyApiRequest } from "../api/proxy.mjs";

const file = (name) => readFileSync(new URL("../" + name, import.meta.url));

test("Migrated students retain progress and receive one score per submission", async () => {
  const sqlite = new DatabaseSync(":memory:");
  try {
    sqlite.exec("PRAGMA foreign_keys=ON;");
    for (const filename of ["0000_campus", "0001_public_services"]) {
      sqlite.exec(file("drizzle/" + filename + ".sql").toString());
    }
    const db = {
      prepare(query) {
        const statement = sqlite.prepare(query);
        return {
          bind(...args) {
            return {
              first: () => statement.get(...args),
              all: () => ({ results: statement.all(...args) }),
              run: () => statement.run(...args),
            };
          },
        };
      },
    };
    let cookie = "";
    const call = (endpoint, data) =>
      api(
        new Request("http://localhost/api/" + endpoint, {
          method: data === undefined ? "GET" : "POST",
          headers: { "Content-Type": "application/json", Cookie: cookie },
          body: JSON.stringify(data),
        }),
        db,
      );
    const login = await call("login", {
      email: "demo@cipherschool.test",
      password: "CipherDemo2026!",
    });
    assert.equal(login.status, 200);
    cookie = login.headers.get("set-cookie").split(";")[0];
    await call("progress", { step: 7 });
    sqlite.exec(file("drizzle/0002_quiz_attempts.sql").toString());
    assert.deepEqual((await (await call("quiz")).json()).steps, [7]);
    assert.equal((await call("quiz", [])).status, 400);
    assert.equal(lessons.length, 12);
    for (const [step, lesson] of lessons.entries()) {
      const payload = {
        step,
        answers: [lesson.correct, modules[step].checkpoint.correct],
        attemptId: crypto.randomUUID(),
      };
      assert.equal((await call("quiz", payload)).status, 200);
      const saved = await (await call("quiz", payload)).json();
      const summary = saved.scores.find((item) => item.step === step);
      assert.equal(summary.best, 2);
      assert.equal(summary.attempts, 1);
      assert.ok(saved.steps.includes(step));
      assert.ok(simulations[modules[step].simulation]);
    }
    const record = await (await call("quiz")).json();
    assert.equal(record.steps.length, 12);
    assert.equal(record.recent.length, 5);
    await call("logout", {});
    assert.equal((await call("quiz")).status, 401);
  } finally {
    sqlite.close();
  }
});

test("Every exhibit ships with animated geometry, its camera, inspectable devices and a poster", () => {
  assert.equal(Object.keys(simulations).length, 11);
  for (const id of ["hero", ...Object.keys(simulations)]) {
    const model = file("public/assets/models/" + id + ".glb");
    assert.equal(model.toString("ascii", 0, 4), "glTF");
    const gltf = JSON.parse(model.subarray(20, 20 + model.readUInt32LE(12)));
    assert.ok(gltf.animations.length > 0 && gltf.cameras.length > 0);
    const parts = new Set(gltf.nodes.map((node) => node.extras?.part));
    for (const part of simulations[id]?.parts || [])
      assert.ok(parts.has(part.id), id + " / " + part.id);
    assert.equal(
      file("public/assets/images/" + id + ".webp").toString("ascii", 8, 12),
      "WEBP",
    );
  }
});

test("Sandbox shell supports cd, ls, mkdir, pwd, whoami, ping, cat, and touch safely", async () => {
  const shell = createSandboxShell();
  assert.equal(shell.run("pwd"), "/home/student");
  assert.equal(shell.run("whoami"), "student");
  assert.match(shell.run("ls"), /labs\//);
  assert.match(shell.run("ls -la"), /\.\/\n/);
  assert.equal(shell.run("Cd labs"), "");
  assert.equal(shell.run("pwd"), "/home/student/labs");
  assert.equal(shell.prompt(), "student ~/labs $");
  assert.match(shell.run("cat firewall.rules"), /ALLOW inbound TCP 443/);
  assert.equal(shell.run("mkdir audit"), "");
  assert.match(shell.run("ls"), /audit\//);
  assert.equal(shell.run("mkdir -p deep/nested"), "");
  assert.equal(shell.run("cd deep/nested"), "");
  assert.equal(shell.run("pwd"), "/home/student/labs/deep/nested");
  assert.equal(shell.run("touch report.txt"), "");
  assert.match(shell.run("ls"), /report\.txt/);
  assert.equal(shell.run("cd .."), "");
  assert.equal(shell.run("pwd"), "/home/student/labs/deep");
  assert.equal(shell.run("cd ~"), "");
  assert.equal(shell.run("pwd"), "/home/student");
  assert.match(shell.run("mkdir ../bad/name"), /No such file or directory|Invalid name/);
  assert.match(shell.run("cd missing"), /No such file or directory/);
  assert.match(shell.run("ping -c 2 edge-01"), /SIMULATED PING edge-01 \(10\.10\.0\.1\).*2 packets transmitted, 2 received/s);
  assert.match(shell.run("ping bad;host"), /Invalid host name/);

  const sqlite = new DatabaseSync(":memory:");
  try {
    sqlite.exec("PRAGMA foreign_keys=ON;");
    for (const filename of ["0000_campus", "0001_public_services", "0002_quiz_attempts"]) {
      sqlite.exec(file("drizzle/" + filename + ".sql").toString());
    }
    const db = {
      prepare(query) {
        const statement = sqlite.prepare(query);
        return {
          bind(...args) {
            return {
              first: () => statement.get(...args),
              all: () => ({ results: statement.all(...args) }),
              run: () => statement.run(...args),
            };
          },
        };
      },
    };
    const res = await api(
      new Request("http://localhost/api/terminal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: "help" }),
      }),
      db,
    );
    assert.equal(res.status, 200);
    const { output } = await res.json();
    for (const word of ["pwd", "whoami", "ls", "cd", "mkdir", "ping"]) {
      assert.match(output, new RegExp("\\b" + word + "\\b"));
    }

    const health = await api(new Request("http://localhost/api/health"), db);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { ok: true });

    const allowed = ["https://cipher-school.vercel.app"];
    const preflight = await api(
      new Request("https://api.example.com/api/login", {
        method: "OPTIONS",
        headers: { Origin: "https://cipher-school.vercel.app" },
      }),
      db,
      "local",
      undefined,
      { allowedOrigins: allowed },
    );
    assert.equal(preflight.status, 204);
    assert.equal(
      preflight.headers.get("access-control-allow-origin"),
      "https://cipher-school.vercel.app",
    );

    const blocked = await api(
      new Request("https://api.example.com/api/login", {
        method: "POST",
        headers: {
          Origin: "https://evil.example",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: "a@b.com", password: "x" }),
      }),
      db,
      "local",
      undefined,
      { allowedOrigins: allowed },
    );
    assert.equal(blocked.status, 403);
  } finally {
    sqlite.close();
  }
});

test("Vercel API proxy validates BACKEND_URL, paths, and forwards Set-Cookie", async () => {
  const unconfigured = await proxyApiRequest(
    new Request("https://cipher-school.vercel.app/api/proxy?path=health"),
    "",
  );
  assert.equal(unconfigured.status, 503);

  const insecureBackend = await proxyApiRequest(
    new Request("https://cipher-school.vercel.app/api/proxy?path=health"),
    "http://example.com",
  );
  assert.equal(insecureBackend.status, 503);

  const badPath = await proxyApiRequest(
    new Request("https://cipher-school.vercel.app/api/proxy?path=../etc/passwd"),
    "https://cipherschool-api.onrender.com",
  );
  assert.equal(badPath.status, 404);

  const loopPath = await proxyApiRequest(
    new Request("https://cipher-school.vercel.app/api/proxy?path=proxy"),
    "https://cipherschool-api.onrender.com",
  );
  assert.equal(loopPath.status, 404);

  let forwardedUrl = "";
  let forwardedOrigin = "";
  const ok = await proxyApiRequest(
    new Request("https://cipher-school.vercel.app/api/proxy?path=login", {
      method: "POST",
      headers: {
        Origin: "https://cipher-school.vercel.app",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email: "demo@cipherschool.test", password: "x" }),
    }),
    "https://cipherschool-api.onrender.com",
    async (url, init) => {
      forwardedUrl = String(url);
      forwardedOrigin = init.headers.get("origin");
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Set-Cookie": "cipher_session=abc; HttpOnly; SameSite=Lax; Path=/; Secure",
        },
      });
    },
  );
  assert.equal(ok.status, 200);
  assert.equal(forwardedUrl, "https://cipherschool-api.onrender.com/api/login");
  assert.equal(forwardedOrigin, "https://cipher-school.vercel.app");
  assert.match(ok.headers.get("set-cookie") || "", /cipher_session=abc/);
});
