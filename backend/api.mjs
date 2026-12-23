import { checkDomain } from "./dns.mjs";
import { createSandboxShell } from "../public/sandbox-shell.js";
const hex = (bytes) =>
  Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
const encode = (value) => new TextEncoder().encode(value);
const digest = async (text) =>
  hex(await crypto.subtle.digest("SHA-256", encode(text)));
const rand = () => hex(crypto.getRandomValues(new Uint8Array(32)));
async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw",
    encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return hex(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: encode(salt),
        iterations: 100000,
        hash: "SHA-256",
      },
      key,
      256,
    ),
  );
}
function reply(body, status = 200, headers = {}) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });
}
function siteUrl(raw) {
  if (typeof raw !== "string" || !raw.trim() || raw.length > 2048) return "";
  try {
    const u = new URL(raw.includes("://") ? raw : "https://" + raw);
    if (
      !["http:", "https:"].includes(u.protocol) ||
      u.username ||
      u.password ||
      !/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(
        u.hostname,
      )
    )
      return "";
    return u.origin;
  } catch {
    return "";
  }
}
async function throttle(db, key, limit, window) {
  const now = Date.now();
  const count = await db
    .prepare(
      "INSERT INTO attempts(key,count,until_time) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN until_time<=? THEN 1 ELSE count+1 END, until_time=CASE WHEN until_time<=? THEN excluded.until_time ELSE until_time END RETURNING count",
    )
    .bind(key, now + window, now, now)
    .first();
  return count.count > limit;
}
export async function api(
  req,
  db,
  clientKey = "local",
  lookup = checkDomain,
  options = {},
) {
  const allowedOrigins = Array.isArray(options?.allowedOrigins)
    ? options.allowedOrigins
    : [];
  const origin = req.headers.get("origin");
  const corsAllowed = Boolean(origin && allowedOrigins.includes(origin));
  const corsHeaders = corsAllowed
    ? {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Credentials": "true",
        Vary: "Origin",
      }
    : null;

  if (req.method === "OPTIONS") {
    if (corsAllowed) {
      return new Response(null, {
        status: 204,
        headers: {
          ...corsHeaders,
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "600",
        },
      });
    }
    return reply({ error: "Method unavailable." }, 405);
  }

  const res = await handleApi(req, db, clientKey, lookup, allowedOrigins);
  if (!corsHeaders) return res;
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(corsHeaders)) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
}

async function handleApi(req, db, clientKey, lookup, allowedOrigins) {
  const u = new URL(req.url),
    route = u.pathname.slice(5),
    post = req.method === "POST";
  if (req.method !== "GET" && !post)
    return reply({ error: "Method unavailable." }, 405);
  if (route === "health" && !post) return reply({ ok: true });
  let body = {};
  if (post) {
    const origin = req.headers.get("origin");
    if (origin && origin !== u.origin && !allowedOrigins.includes(origin))
      return reply(
        { error: "Please submit this form from CipherSchool." },
        403,
      );
    if (!req.headers.get("content-type")?.startsWith("application/json"))
      return reply({ error: "A JSON request is required." }, 415);
    const raw = await req.text();
    if (raw.length > 10000) return reply({ error: "Request too large." }, 413);
    try {
      body = JSON.parse(raw);
      if (!body || typeof body !== "object" || Array.isArray(body))
        throw Error();
    } catch {
      return reply({ error: "Invalid form data." }, 400);
    }
  }
  const token = (req.headers.get("cookie") || "").match(
    /(?:^|;\s*)cipher_session=([a-f0-9]{64})(?:;|$)/,
  )?.[1];
  const get = (sql, ...params) =>
    db
      .prepare(sql)
      .bind(...params)
      .first();
  const run = (sql, ...params) =>
    db
      .prepare(sql)
      .bind(...params)
      .run();
  const all = async (sql, ...params) =>
    (
      await db
        .prepare(sql)
        .bind(...params)
        .all()
    ).results;
  const user = token
    ? await get(
        "SELECT u.id,u.name,u.email,u.phone,u.website FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>?",
        await digest(token),
        Date.now(),
      )
    : null;
  const cookie = (v, age) =>
    "cipher_session=" +
    v +
    "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" +
    age +
    (u.protocol === "https:" ? "; Secure" : "");
  if (route === "session" && !post) return reply({ user });
  if (post && (route === "signup" || route === "login")) {
    if (await throttle(db, "auth:" + (await digest(clientKey)), 50, 600000))
      return reply(
        { error: "Too many attempts. Try again in ten minutes." },
        429,
      );
    const email = String(body.email || "")
        .trim()
        .toLowerCase(),
      pw = body.password;
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254 ||
      typeof pw !== "string" ||
      pw.length > 256
    )
      return reply({ error: "Enter a valid email and password." }, 400);
    let id;
    if (route === "signup") {
      if (email === "demo@cipherschool.test")
        return reply({ error: "Use the demo login on the School page." }, 409);
      const name = String(body.name || "").trim(),
        phone = String(body.phone || "").trim(),
        website = siteUrl(body.website);
      if (
        !name ||
        name.length > 100 ||
        !/^\+?[\d\s().-]{7,30}$/.test(phone) ||
        pw.length < 12 ||
        (body.website && !website)
      )
        return reply(
          {
            error:
              "Check your name, phone, website, and password (12 or more characters).",
          },
          400,
        );
      id = crypto.randomUUID();
      const salt = rand();
      const created = await get(
        "INSERT INTO users(id,name,phone,email,password,salt,website) VALUES(?,?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING RETURNING id",
        id,
        name,
        phone,
        email,
        await passwordHash(pw, salt),
        salt,
        website,
      );
      if (!created)
        return reply(
          {
            error:
              "An account with this email already exists. Log in to continue.",
          },
          409,
        );
    } else {
      if (email === "demo@cipherschool.test") {
        await run(
          "INSERT INTO users(id,name,email,phone,password,salt,website) VALUES ('school-demo','Demo Student','demo@cipherschool.test','','ed6d5fb654c45365ace392f0b47802f75108ade7e891ef2df01a26eb0dd4269b','f07800a67bee12382a4522418d1f142213fe84a55eb1acc2d48cfc8f30b90651','') ON CONFLICT DO NOTHING;",
        );
      }
      const record = await get(
        "SELECT id,password,salt FROM users WHERE email=?",
        email,
      );
      const hash = await passwordHash(pw, record?.salt || "cipherschool");
      if (!record || hash !== record.password)
        return reply({ error: "Email or password is incorrect." }, 401);
      id = record.id;
    }
    const secret = rand();
    await run(
      "INSERT INTO sessions VALUES(?,?,?)",
      await digest(secret),
      id,
      Date.now() + 604800000,
    );
    return reply(
      {
        user: await get(
          "SELECT id,name,email,phone,website FROM users WHERE id=?",
          id,
        ),
      },
      200,
      { "Set-Cookie": cookie(secret, 604800) },
    );
  }
  if (route === "logout" && post) {
    if (token)
      await run("DELETE FROM sessions WHERE token=?", await digest(token));
    return reply({ ok: true }, 200, { "Set-Cookie": cookie("", 0) });
  }

  if (route === "quiz") {
    if (!user) return reply({ error: "Log in to view your quiz record." }, 401);
    if (post) {
      const { step, answers, attemptId } = body;
      if (
        !Number.isInteger(step) ||
        step < 0 ||
        step > 11 ||
        !Array.isArray(answers) ||
        answers.length !== 2 ||
        answers.some((a) => !Number.isInteger(a) || a < 0 || a > 2) ||
        typeof attemptId !== "string" ||
        !/^[a-f0-9-]{36}$/.test(attemptId)
      )
        return reply(
          { error: "Complete both questions before submitting." },
          400,
        );
      if (await throttle(db, "quiz:" + user.id, 100, 600000))
        return reply({ error: "Please try again in ten minutes." }, 429);
      const first = [0, 1, 2, 1, 1, 2, 0, 1, 2, 0, 1, 2],
        checkpoint = [1, 2, 0, 2, 0, 1, 2, 0, 1, 2, 0, 1];
      const score =
        Number(answers[0] === first[step]) +
        Number(answers[1] === checkpoint[step]);
      await run(
        "INSERT OR IGNORE INTO quiz_attempts VALUES(?,?,?,?,?)",
        user.id,
        attemptId,
        step,
        score,
        new Date().toISOString(),
      );
    }
    const [scores, recent, progress] = await Promise.all([
      all(
        "SELECT step,MAX(score) AS best,COUNT(*) AS attempts FROM quiz_attempts WHERE user_id=? GROUP BY step",
        user.id,
      ),
      all(
        "SELECT step,score,submitted_at FROM quiz_attempts WHERE user_id=? ORDER BY submitted_at DESC LIMIT 5",
        user.id,
      ),
      all("SELECT step FROM progress WHERE user_id=? ORDER BY step", user.id),
    ]);
    return reply({ scores, recent, steps: progress.map((row) => row.step) });
  }
  if (route === "progress") {
    if (!user) return reply({ error: "Log in to open School." }, 401);
    if (post) {
      if (!Number.isInteger(body.step) || body.step < 0 || body.step >= 12)
        return reply({ error: "Unknown lesson." }, 400);
      await run(
        "INSERT OR IGNORE INTO progress VALUES(?,?)",
        user.id,
        body.step,
      );
    }
    return reply({
      steps: (
        await all(
          "SELECT step FROM progress WHERE user_id=? ORDER BY step",
          user.id,
        )
      ).map((r) => r.step),
    });
  }
  if (route === "requests") {
    if (!post) {
      if (!user)
        return reply({ error: "Log in to see your request history." }, 401);
      if (user.id === "school-demo") return reply({ requests: [] });
      const requests = await all(
        "SELECT id,website,created FROM requests WHERE user_id=? UNION ALL SELECT id,website,created FROM service_requests WHERE user_id=? ORDER BY created DESC",
        user.id,
        user.id,
      );
      return reply({ requests });
    }
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim();
    const phone = String(body.phone || "").trim();
    const website = siteUrl(body.website);
    if (
      !name ||
      name.length > 100 ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !/^\+?[\d\s().-]{7,30}$/.test(phone)
    )
      return reply({ error: "Enter your name, email and phone number." }, 400);
    if (!website || body.authorized !== true)
      return reply(
        { error: "Enter a valid website and confirm your permission." },
        400,
      );
    if (await throttle(db, "form:" + (await digest(clientKey)), 8, 3600000))
      return reply({ error: "Please try again in one hour." }, 429);
    const id = crypto.randomUUID(),
      created = new Date().toISOString();
    const owner = user && user.id !== "school-demo" ? user.id : null;
    await run(
      "INSERT INTO service_requests(id,user_id,name,email,phone,website,created) VALUES(?,?,?,?,?,?,?)",
      id,
      owner,
      name,
      email,
      phone,
      website,
      created,
    );
    return reply({ id, website, created }, 201);
  }
  if (route === "terminal" && post) {
    const rawCmd = String(body.command || "").trim();
    const cmd = rawCmd.toLowerCase();
    const sandbox = createSandboxShell();
    if (sandbox.hasCommand(rawCmd)) {
      return reply({ output: sandbox.run(rawCmd) });
    }
    if (cmd === "nmap demo")
      return reply({
        output:
          "SIMULATED SERVICE INVENTORY · school fixture\nweb-01   TCP 443   HTTPS   expected public service\nedge-01  TCP 22    SSH     management segment only\nEvidence: training inventory. No network scan was run.",
      });
    if (cmd === "gobuster demo")
      return reply({
        output:
          "SIMULATED ROUTE INVENTORY · school fixture\n/         200   public homepage\n/staff    403   denied to guest\nCompare each response with the application’s access policy. No paths were requested.",
      });
    if (/^(nmap|gobuster|gobstur)(?:\s|$)/.test(cmd))
      return reply({
        output:
          "Training reports use fixed data. Enter nmap demo or gobuster demo. For a live domain check use check dns <domain>.",
      });
    if (cmd === "help")
      return reply({
        output:
          "pwd                  Print working sandbox directory\nwhoami               Show current sandbox user\nls [-la] [path]      List sandbox files and folders\ncd <dir>             Change sandbox directory\nmkdir [-p] <dir>     Create a sandbox directory\ncat <file>           Read a sandbox file\ntouch <file>         Create an empty sandbox file\nping [-c 1..4] <host> Simulated reachability check (edge-01, web-01, example.com)\nnmap demo            Read a simulated service inventory\ngobuster demo        Read a simulated route inventory\ncheck dns <domain>   Look up SPF and DMARC public DNS records\nstatus               Show the selected website\nnpm install          Simulate training console setup\nhelp                 List commands\nclear                Clear this terminal",
      });
    if (cmd === "npm install")
      return reply({ output: "Training console ready (simulated install)." });
    const target = siteUrl(body.website || user?.website);
    if (cmd === "status")
      return reply({
        output:
          "Public terminal ready. DNS transport: " +
          (lookup === checkDomain ? "HTTPS" : "operator SSH host") +
          ". Website: " +
          (target ||
            "Enter a website in the form or use check dns example.com."),
      });
    const match = cmd.match(/^check\s+dns(?:\s+(\S+))?$/);
    if (!match)
      return reply({
        output: "Unknown command. Type help to see the available commands.",
      });
    const website = match[1] ? siteUrl(match[1]) : target;
    if (!website)
      return reply(
        { error: "Enter a valid domain, for example check dns example.com." },
        400,
      );
    if (await throttle(db, "dns:" + (await digest(clientKey)), 12, 600000))
      return reply(
        { error: "DNS check limit reached. Try again in ten minutes." },
        429,
      );
    const domain = new URL(website).hostname;
    try {
      return reply({ output: await lookup(domain) });
    } catch {
      return reply(
        {
          error:
            "The DNS check could not reach its configured service. Please retry.",
        },
        503,
      );
    }
  }
  return reply({ error: "Unknown endpoint." }, 404);
}
