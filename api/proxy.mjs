const MAX_BODY_BYTES = 16384;
const UPSTREAM_TIMEOUT_MS = 55000;

function parseBackendOrigin(raw) {
  if (typeof raw !== "string" || !raw.trim()) return "";
  try {
    const u = new URL(raw.trim());
    if (u.username || u.password) return "";
    const isLocal = u.hostname === "localhost" || u.hostname === "127.0.0.1";
    if (u.protocol !== "https:" && !(u.protocol === "http:" && isLocal)) {
      return "";
    }
    return u.origin;
  } catch {
    return "";
  }
}

function safeApiPath(raw) {
  if (typeof raw !== "string") return null;
  const clean = raw.replace(/^\/+/, "");
  if (
    clean.length > 128 ||
    clean.includes("..") ||
    !/^[a-zA-Z0-9/_-]*$/.test(clean)
  ) {
    return null;
  }
  return "/api/" + clean;
}

export async function proxyApiRequest(
  req,
  backendRaw = process.env.BACKEND_URL,
  fetchImpl = fetch,
) {
  const backendOrigin = parseBackendOrigin(backendRaw);
  if (!backendOrigin) {
    return Response.json(
      { error: "Backend service is not configured." },
      { status: 503 },
    );
  }

  const reqUrl = new URL(req.url);
  let apiPath = null;
  if (reqUrl.searchParams.has("path")) {
    apiPath = safeApiPath(reqUrl.searchParams.get("path"));
  } else if (reqUrl.pathname.startsWith("/api/")) {
    apiPath = safeApiPath(reqUrl.pathname.slice(5));
  }
  if (!apiPath || apiPath === "/api/proxy") {
    return Response.json({ error: "Unknown endpoint." }, { status: 404 });
  }

  if (!["GET", "HEAD", "POST"].includes(req.method)) {
    return Response.json({ error: "Method unavailable." }, { status: 405 });
  }

  const browserOrigin = req.headers.get("origin");
  if (req.method === "POST" && browserOrigin && browserOrigin !== reqUrl.origin) {
    return Response.json(
      { error: "Please submit this form from CipherSchool." },
      { status: 403 },
    );
  }

  let body;
  if (req.method === "POST") {
    body = await req.text();
    if (body.length > MAX_BODY_BYTES) {
      return Response.json({ error: "Request too large." }, { status: 413 });
    }
  }

  const targetUrl = new URL(apiPath, backendOrigin);
  for (const [key, value] of reqUrl.searchParams.entries()) {
    if (key !== "path") targetUrl.searchParams.append(key, value);
  }

  const headers = new Headers();
  for (const name of ["accept", "content-type", "cookie", "origin"]) {
    const val = req.headers.get(name);
    if (val) headers.set(name, val);
  }
  const forwardedFor =
    req.headers.get("x-forwarded-for") ||
    req.headers.get("x-real-ip") ||
    "";
  if (forwardedFor) headers.set("x-forwarded-for", forwardedFor);

  try {
    const upstream = await fetchImpl(targetUrl, {
      method: req.method,
      headers,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    const outHeaders = new Headers();
    for (const name of ["content-type", "cache-control"]) {
      const val = upstream.headers.get(name);
      if (val) outHeaders.set(name, val);
    }
    if (typeof upstream.headers.getSetCookie === "function") {
      for (const sc of upstream.headers.getSetCookie()) {
        outHeaders.append("set-cookie", sc);
      }
    } else {
      const sc = upstream.headers.get("set-cookie");
      if (sc) outHeaders.set("set-cookie", sc);
    }

    return new Response(req.method === "HEAD" ? null : upstream.body, {
      status: upstream.status,
      headers: outHeaders,
    });
  } catch {
    return Response.json(
      { error: "Backend service is temporarily unavailable. Please retry." },
      { status: 502 },
    );
  }
}

export const GET = (req) => proxyApiRequest(req);
export const HEAD = (req) => proxyApiRequest(req);
export const POST = (req) => proxyApiRequest(req);
