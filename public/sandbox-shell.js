const SANDBOX_HOME = "/home/student";
const SANDBOX_MAX_NODES = 200;
const SANDBOX_MAX_DEPTH = 16;

const SANDBOX_LAB_HOSTS = {
  localhost: "127.0.0.1",
  "127.0.0.1": "127.0.0.1",
  workstation: "10.10.1.15",
  "client-01": "10.10.1.15",
  firewall: "10.10.0.1",
  "edge-01": "10.10.0.1",
  server: "10.10.2.20",
  "web-01": "10.10.2.20",
};

export const SANDBOX_COMMANDS = [
  "pwd",
  "whoami",
  "ls",
  "cd",
  "mkdir",
  "ping",
  "cat",
  "touch",
];

function tokenizeCommand(raw) {
  const tokens = [];
  let current = "";
  let quote = "";
  let hasToken = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quote) {
      if (ch === quote) quote = "";
      else {
        current += ch;
        hasToken = true;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      hasToken = true;
    } else if (/\s/.test(ch)) {
      if (hasToken) {
        tokens.push(current);
        current = "";
        hasToken = false;
      }
    } else {
      current += ch;
      hasToken = true;
    }
  }
  if (quote) return { error: "Unclosed quote in command." };
  if (hasToken) tokens.push(current);
  return { tokens };
}

function isValidEntryName(name) {
  return (
    typeof name === "string" &&
    name.length > 0 &&
    name.length <= 64 &&
    name !== "." &&
    name !== ".." &&
    /^[A-Za-z0-9._ -]+$/.test(name)
  );
}

function isValidIpv4(host) {
  const parts = host.split(".");
  if (parts.length !== 4) return false;
  return parts.every((p) => /^(?:0|[1-9]\d{0,2})$/.test(p) && Number(p) <= 255);
}

function isValidHostname(host) {
  return (
    host.length > 0 &&
    host.length <= 253 &&
    /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i.test(
      host,
    )
  );
}

function simulatedIpForHost(host) {
  const lower = host.toLowerCase();
  if (SANDBOX_LAB_HOSTS[lower]) return SANDBOX_LAB_HOSTS[lower];
  if (isValidIpv4(host)) return host;
  let hash = 0;
  for (let i = 0; i < lower.length; i++) {
    hash = (hash * 31 + lower.charCodeAt(i)) >>> 0;
  }
  const a = 198;
  const b = 51;
  const c = 100;
  const d = (hash % 250) + 2;
  return `${a}.${b}.${c}.${d}`;
}

function createInitialTree() {
  const dir = (children) => ({ type: "dir", children });
  const file = (content) => ({ type: "file", content });
  return dir({
    home: dir({
      student: dir({
        "readme.txt": file(
          "CipherSchool Sandbox Shell\nTry: pwd, whoami, ls -la, cd labs, cat firewall.rules, mkdir audit, ping edge-01",
        ),
        labs: dir({
          "firewall.rules": file(
            "# edge-01 packet filter\nALLOW inbound TCP 443 -> web-01\nDENY  inbound ALL",
          ),
          hosts: file(
            "127.0.0.1   localhost\n10.10.1.15  workstation client-01\n10.10.0.1   firewall edge-01\n10.10.2.20  server web-01",
          ),
        }),
        notes: dir({
          "checklist.md": file(
            "1. Check SPF and DMARC with: check dns example.com\n2. Inspect least-privilege firewall rules\n3. Enforce HTTPS and Content-Security-Policy",
          ),
        }),
      }),
    }),
    etc: dir({
      hosts: file("127.0.0.1 localhost\n10.10.0.1 edge-01\n10.10.2.20 web-01"),
      passwd: file(
        "root:x:0:0:root:/root:/bin/sh\nstudent:x:1000:1000:CipherSchool Learner:/home/student:/bin/sh",
      ),
    }),
    var: dir({
      log: dir({
        "auth.log": file(
          "2026-12-01T09:14:22Z sshd[412]: Accepted publickey for student from 10.10.1.15 port 51422\n2026-12-01T09:18:05Z sudo: student : TTY=pts/0 ; COMMAND=/usr/bin/check-dns",
        ),
      }),
    }),
  });
}

/**
 * Creates an isolated in-memory virtual sandbox shell for CipherSchool terminals.
 */
export function createSandboxShell({ user = "student" } = {}) {
  const root = createInitialTree();
  let cwd = SANDBOX_HOME;
  let prevCwd = SANDBOX_HOME;
  let nodeCount = 14;

  function resolvePath(input = ".") {
    let raw = String(input || ".").trim();
    if (raw === "~" || raw.startsWith("~/")) {
      raw = SANDBOX_HOME + raw.slice(1);
    }
    const baseParts = raw.startsWith("/")
      ? []
      : cwd.split("/").filter(Boolean);
    for (const part of raw.split("/")) {
      if (!part || part === ".") continue;
      if (part === "..") baseParts.pop();
      else baseParts.push(part);
    }
    return "/" + baseParts.join("/");
  }

  function getNode(absPath) {
    if (absPath === "/") return root;
    const parts = absPath.split("/").filter(Boolean);
    let node = root;
    for (const part of parts) {
      if (!node || node.type !== "dir") return null;
      if (!Object.hasOwn(node.children, part)) return null;
      node = node.children[part];
    }
    return node;
  }

  function prompt() {
    let display = cwd;
    if (cwd === SANDBOX_HOME) display = "~";
    else if (cwd.startsWith(SANDBOX_HOME + "/")) {
      display = "~" + cwd.slice(SANDBOX_HOME.length);
    }
    if (display.length > 24) {
      const tail = display.split("/").slice(-2).join("/");
      display = "…/" + tail;
    }
    return `${user} ${display} $`;
  }

  function hasCommand(raw) {
    const first = String(raw || "")
      .trim()
      .split(/\s+/)[0]
      ?.toLowerCase();
    return SANDBOX_COMMANDS.includes(first);
  }

  function formatLongEntry(name, node) {
    if (node.type === "dir") {
      return `drwxr-xr-x  ${user}  ${String(Object.keys(node.children).length).padStart(4, " ")}  ${name}/`;
    }
    return `-rw-r--r--  ${user}  ${String(node.content.length).padStart(4, " ")}  ${name}`;
  }

  function runLs(args) {
    let showAll = false;
    let longFmt = false;
    const targets = [];
    for (const arg of args) {
      if (arg.startsWith("-") && arg.length > 1) {
        for (const flag of arg.slice(1)) {
          if (flag === "a") showAll = true;
          else if (flag === "l") longFmt = true;
          else if (flag === "1") continue;
          else return `ls: invalid option -- '${flag}'`;
        }
      } else {
        targets.push(arg);
      }
    }
    const list = targets.length ? targets : ["."];
    const blocks = [];
    for (const target of list) {
      const abs = resolvePath(target);
      const node = getNode(abs);
      if (!node) {
        blocks.push(`ls: cannot access '${target}': No such file or directory`);
        continue;
      }
      if (node.type === "file") {
        blocks.push(longFmt ? formatLongEntry(target, node) : target);
        continue;
      }
      const names = Object.keys(node.children).sort((a, b) =>
        a.localeCompare(b),
      );
      const lines = [];
      if (list.length > 1) lines.push(`${target}:`);
      if (showAll) {
        lines.push(longFmt ? `drwxr-xr-x  ${user}     0  ./` : "./");
        lines.push(longFmt ? `drwxr-xr-x  ${user}     0  ../` : "../");
      }
      for (const name of names) {
        const child = node.children[name];
        if (longFmt) lines.push(formatLongEntry(name, child));
        else lines.push(child.type === "dir" ? `${name}/` : name);
      }
      if (!lines.length && !showAll) {
        lines.push("(empty directory)");
      }
      blocks.push(lines.join(longFmt || list.length > 1 ? "\n" : "  "));
    }
    return blocks.join("\n\n");
  }

  function runCd(args) {
    if (args.length > 1) return "cd: too many arguments";
    const target = args[0];
    if (!target || target === "~") {
      prevCwd = cwd;
      cwd = SANDBOX_HOME;
      return "";
    }
    if (target === "-") {
      const next = prevCwd;
      prevCwd = cwd;
      cwd = next;
      return cwd;
    }
    const abs = resolvePath(target);
    const node = getNode(abs);
    if (!node) return `cd: ${target}: No such file or directory`;
    if (node.type !== "dir") return `cd: ${target}: Not a directory`;
    prevCwd = cwd;
    cwd = abs;
    return "";
  }

  function runMkdir(args) {
    let parents = false;
    const targets = [];
    for (const arg of args) {
      if (arg === "-p") parents = true;
      else if (arg.startsWith("-")) return `mkdir: invalid option -- '${arg.slice(1)}'`;
      else targets.push(arg);
    }
    if (!targets.length) return "mkdir: missing operand\nUsage: mkdir [-p] <directory>";

    const messages = [];
    for (const target of targets) {
      const abs = resolvePath(target);
      if (abs === "/") {
        if (!parents) messages.push("mkdir: cannot create directory '/': File exists");
        continue;
      }
      const parts = abs.split("/").filter(Boolean);
      if (parts.length > SANDBOX_MAX_DEPTH) {
        messages.push(`mkdir: cannot create directory '${target}': Path depth limit reached`);
        continue;
      }
      const invalid = parts.find((p) => !isValidEntryName(p));
      if (invalid) {
        messages.push(`mkdir: cannot create directory '${target}': Invalid name`);
        continue;
      }
      let current = root;
      let failed = false;
      for (let i = 0; i < parts.length; i++) {
        const segment = parts[i];
        const isLast = i === parts.length - 1;
        const existing = Object.hasOwn(current.children, segment)
          ? current.children[segment]
          : null;
        if (existing) {
          if (existing.type !== "dir") {
            messages.push(`mkdir: cannot create directory '${target}': File exists`);
            failed = true;
            break;
          }
          if (isLast && !parents) {
            messages.push(`mkdir: cannot create directory '${target}': File exists`);
            failed = true;
            break;
          }
          current = existing;
          continue;
        }
        if (!isLast && !parents) {
          messages.push(
            `mkdir: cannot create directory '${target}': No such file or directory`,
          );
          failed = true;
          break;
        }
        if (nodeCount >= SANDBOX_MAX_NODES) {
          messages.push("mkdir: sandbox filesystem entry limit reached");
          failed = true;
          break;
        }
        const created = { type: "dir", children: {} };
        current.children[segment] = created;
        nodeCount++;
        current = created;
      }
      if (!failed && parents === false) continue;
    }
    return messages.join("\n");
  }

  function runCat(args) {
    if (!args.length) return "cat: missing file operand\nUsage: cat <file>";
    const outputs = [];
    for (const target of args) {
      const abs = resolvePath(target);
      const node = getNode(abs);
      if (!node) outputs.push(`cat: ${target}: No such file or directory`);
      else if (node.type === "dir") outputs.push(`cat: ${target}: Is a directory`);
      else outputs.push(node.content);
    }
    return outputs.join("\n");
  }

  function runTouch(args) {
    if (!args.length) return "touch: missing file operand\nUsage: touch <file>";
    const errors = [];
    for (const target of args) {
      const abs = resolvePath(target);
      const parts = abs.split("/").filter(Boolean);
      const name = parts.pop();
      if (!name || !isValidEntryName(name) || parts.length >= SANDBOX_MAX_DEPTH) {
        errors.push(`touch: cannot touch '${target}': Invalid filename`);
        continue;
      }
      const parent = getNode("/" + parts.join("/"));
      if (!parent || parent.type !== "dir") {
        errors.push(`touch: cannot touch '${target}': No such file or directory`);
        continue;
      }
      if (Object.hasOwn(parent.children, name)) {
        if (parent.children[name].type === "dir") {
          errors.push(`touch: cannot touch '${target}': Is a directory`);
        }
        continue;
      }
      if (nodeCount >= SANDBOX_MAX_NODES) {
        errors.push("touch: sandbox filesystem entry limit reached");
        continue;
      }
      parent.children[name] = { type: "file", content: "" };
      nodeCount++;
    }
    return errors.join("\n");
  }

  function runPing(args) {
    let count = 4;
    let host = "";
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === "-c") {
        const next = args[++i];
        const parsed = Number(next);
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 4) {
          return "ping: count (-c) must be between 1 and 4 in the sandbox";
        }
        count = parsed;
      } else if (arg.startsWith("-")) {
        return `ping: invalid option -- '${arg.slice(1)}'\nUsage: ping [-c 1..4] <host>`;
      } else if (!host) {
        host = arg;
      } else {
        return "ping: specify one target host\nUsage: ping [-c 1..4] <host>";
      }
    }
    if (!host) return "ping: missing host operand\nUsage: ping [-c 1..4] <host>";
    if (!isValidIpv4(host) && !isValidHostname(host)) {
      return `ping: cannot resolve ${host}: Invalid host name`;
    }
    const ip = simulatedIpForHost(host);
    const isLocal = ip === "127.0.0.1";
    const lines = [
      `SIMULATED PING ${host} (${ip}): 56 data bytes (sandbox — no network packets sent)`,
    ];
    const times = [];
    for (let seq = 1; seq <= count; seq++) {
      const rtt = isLocal
        ? 0.08 + seq * 0.01
        : Number((12.4 + ((host.length * 3 + seq * 7) % 19) * 0.37).toFixed(2));
      times.push(rtt);
      lines.push(
        `64 bytes from ${ip}: icmp_seq=${seq} ttl=${isLocal ? 64 : 56} time=${rtt.toFixed(2)} ms`,
      );
    }
    const min = Math.min(...times).toFixed(2);
    const max = Math.max(...times).toFixed(2);
    const avg = (times.reduce((a, b) => a + b, 0) / times.length).toFixed(2);
    lines.push(
      `\n--- ${host} simulated ping statistics ---\n${count} packets transmitted, ${count} received, 0% packet loss\nrtt min/avg/max = ${min}/${avg}/${max} ms`,
    );
    return lines.join("\n");
  }

  function run(raw) {
    const trimmed = String(raw || "").trim();
    if (!trimmed) return "";
    const parsed = tokenizeCommand(trimmed);
    if (parsed.error) return parsed.error;
    const [verbRaw, ...args] = parsed.tokens;
    const verb = verbRaw.toLowerCase();
    switch (verb) {
      case "pwd":
        return cwd;
      case "whoami":
        return user;
      case "ls":
        return runLs(args);
      case "cd":
        return runCd(args);
      case "mkdir":
        return runMkdir(args);
      case "cat":
        return runCat(args);
      case "touch":
        return runTouch(args);
      case "ping":
        return runPing(args);
      default:
        return null;
    }
  }

  return {
    hasCommand,
    run,
    prompt,
    getCwd: () => cwd,
  };
}
