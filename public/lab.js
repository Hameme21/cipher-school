import { cases } from "./cases.js";
import { icon } from "./icons.js";
import { renderNetwork } from "./network.js";
const mdn =
  "https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Transport_Layer_Security";
const csp =
  "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy";
const cisa =
  "https://www.cisa.gov/sites/default/files/2024-09/Secure-Our-World-MFA-Tip-Sheet.pdf";
const lessons = [
  {
    name: "Meet the network",
    node: "workstation",
    title: "Follow a web request",
    text: "A browser asks for a page. That request travels from the workstation, through the firewall, to the web server. Select a device to see its part in the journey.",
    task: "Select the workstation to inspect the client.",
    cmd: "inspect workstation",
    q: "Which device starts the web request?",
    answers: ["Workstation", "Firewall", "Web server"],
    correct: 0,
    source: mdn,
  },
  {
    name: "Filter traffic",
    node: "firewall",
    title: "Read a firewall rule",
    text: "The firewall checks incoming traffic against its rules. In this simulation, the web service accepts HTTPS traffic on TCP port 443.",
    task: "Inspect the firewall and read its simulated rule.",
    cmd: "inspect firewall",
    q: "Which rule admits HTTPS traffic in this lab?",
    answers: [
      "Deny all incoming TCP",
      "Allow TCP port 443",
      "Allow only port 25",
    ],
    correct: 1,
    source: mdn,
  },
  {
    name: "Protect the browser",
    node: "server",
    title: "Inspect response headers",
    text: "The server returns a page and its response headers. Content-Security-Policy tells the browser which sources it may load for this page.",
    task: "Inspect the server to see its sample policy.",
    cmd: "inspect server",
    q: "What does Content-Security-Policy control?",
    answers: [
      "The server IP address",
      "The account password",
      "Sources a browser may load",
    ],
    correct: 2,
    source: csp,
  },
  {
    name: "Secure access",
    node: "workstation",
    title: "Add a second factor",
    text: "A password proves knowledge of a secret. A security key can add a possession factor so that a stolen password alone is insufficient to enter an account.",
    task: "Review the sample sign-in policy in the terminal.",
    cmd: "show policy",
    q: "Which option combines two different factors?",
    answers: [
      "A password and a PIN",
      "A password and a security key",
      "Two different passwords",
    ],
    correct: 1,
    source: cisa,
  },
];
lessons.push(...cases);
const foundationNotes = [
  "The browser initiates an HTTPS connection. The firewall checks the traffic and the server returns the response. Each component sees a different part of the exchange.",
  "A rule matches traffic attributes such as direction, protocol and port. Check its action and the default policy for unmatched traffic.",
  "A response header instructs the browser how to handle content. Review allowed sources in context and test the policy with the resources the page requires.",
  "A second independent factor reduces the risk from password theft. Two knowledge-based secrets still represent the same factor type.",
];
const devices = {
  workstation: [
    "Workstation",
    "The client opens the connection and requests a web page.",
  ],
  firewall: ["Firewall", "The lab firewall allows incoming TCP on port 443."],
  server: [
    "Web server",
    "The server responds with a page and its content security policy.",
  ],
};
const outputs = {
  "inspect workstation":
    "Workstation · client-01\nBrowser → HTTPS request → firewall",
  "inspect firewall":
    "Firewall · edge-01\nALLOW inbound TCP 443 → web-01\nDefault inbound action: deny",
  "inspect server":
    "Web server · web-01\nHTTP 200 OK\nContent-Security-Policy: default-src 'self'",
  "show policy":
    "Training account policy\nFirst factor: password\nSecond factor: security key",
  "npm install": "Training tools ready. Simulated install complete.",
};
export function mountLab(host, { full = false, user, api, login, toast }) {
  let step = 0,
    tab = "Lesson",
    done = [],
    view,
    selected = "",
    activity = [],
    term = [],
    disposed = false,
    quizResult = null,
    saving = false;
  const applied = new Set();
  const guestKey = "cipher-guest-progress-v1";
  try {
    const local = JSON.parse(localStorage.getItem(guestKey) || "[]");
    if (!user && Array.isArray(local))
      done = local.filter(
        (x) => Number.isInteger(x) && x >= 0 && x < lessons.length,
      );
  } catch {}
  host.replaceChildren(
    document.querySelector("#lab-shell").content.cloneNode(true),
  );
  const $ = (s) => host.querySelector(s),
    panel = $(".lab-panel");
  function showDevice(id) {
    selected = id;
    const note = $(".device-note");
    note.hidden = false;
    note.textContent = devices[id].join(" · ");
    activity.push("Inspected " + devices[id][0]);
  }
  view = renderNetwork($(".network-view"), { onSelect: showDevice });
  host
    .querySelectorAll("[data-zoom]")
    .forEach((b) => (b.onclick = () => view.zoom(Number(b.dataset.zoom))));
  $("[data-reset]").onclick = () => view.reset();
  function go(i) {
    step = i;
    tab = "Lesson";
    quizResult = null;
    selected = "";
    $(".device-note").hidden = true;
    view.setSelected(lessons[i].node);
    draw();
  }
  function caseReport(cmd) {
    const index = lessons.findIndex((item) => item.action && item.cmd === cmd);
    if (index < 0) return "Unknown command. Type help.";
    return (
      "Training case: " +
      lessons[index].title +
      "\n" +
      (applied.has(index) ? lessons[index].after : lessons[index].before)
    );
  }
  function draw() {
    if (disposed) return;
    const l = lessons[step];
    $(".lesson-count").innerHTML =
      "<span>" +
      done.length +
      " / " +
      lessons.length +
      ' complete</span><b><i style="width:' +
      (100 * done.length) / lessons.length +
      '%"></i></b>';
    $(".lab-tabs").replaceChildren();
    for (const [name, ic] of [
      ["Lesson", "book"],
      ["Terminal", "terminal"],
      ["Quiz", "check"],
      ["Notes", "file"],
    ]) {
      const b = document.createElement("button");
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(name === tab));
      b.className = name === tab ? "active" : "";
      b.innerHTML = icon(ic, 15) + name;
      b.onclick = () => {
        tab = name;
        draw();
      };
      $(".lab-tabs").append(b);
    }
    $(".timeline").replaceChildren();
    lessons.forEach((item, i) => {
      const b = document.createElement("button");
      b.className =
        (i === step ? "current " : "") + (done.includes(i) ? "completed" : "");
      b.innerHTML =
        "<span>" +
        (done.includes(i) ? icon("check", 13) : i + 1) +
        "</span>" +
        item.name;
      b.onclick = () => go(i);
      $(".timeline").append(b);
    });
    panel.replaceChildren(
      document
        .querySelector("#panel-" + tab.toLowerCase())
        .content.cloneNode(true),
    );
    if (tab === "Lesson") {
      panel.querySelector(".tinylabel").textContent =
        "LESSON " + String(step + 1).padStart(2, "0") + " / " + lessons.length;
      panel.querySelector("h3").textContent = l.title;
      panel.querySelector("p").textContent = l.text;
      panel.querySelector("[data-task]").textContent = l.task;
      const exercise = panel.querySelector(".case-exercise");
      exercise.hidden = !l.action;
      if (l.action) {
        const toggle = exercise.querySelector("button");
        const update = () => {
          toggle.textContent = applied.has(step) ? "Reset scenario" : l.action;
          exercise.querySelector("output").textContent = applied.has(step)
            ? l.after
            : l.before;
        };
        toggle.onclick = () => {
          if (applied.has(step)) applied.delete(step);
          else {
            applied.add(step);
            activity.push(l.action);
          }
          update();
        };
        update();
      }
      panel.querySelector("[data-quiz]").onclick = () => {
        tab = "Quiz";
        draw();
      };
    } else if (tab === "Quiz") {
      panel.querySelector("h3").textContent = l.q;
      l.answers.forEach((a, i) => {
        const b = document.createElement("button");
        b.className =
          "answer" +
          (quizResult === i
            ? i === l.correct
              ? " correct"
              : " incorrect"
            : "");
        b.textContent = a;
        b.onclick = async () => {
          if (saving) return;
          quizResult = i;
          draw();
          if (i === l.correct && !done.includes(step)) {
            saving = true;
            try {
              const next = user
                ? (await api("progress", { step })).steps
                : [...done, step];
              done = next;
              if (!user) localStorage.setItem(guestKey, JSON.stringify(done));
              activity.push("Completed " + l.name);
              draw();
            } catch (e) {
              toast(e.message);
            } finally {
              saving = false;
            }
          }
        };
        panel.querySelector(".answers").append(b);
      });
      if (quizResult !== null) {
        panel.querySelector(".quiz-feedback").textContent =
          quizResult === l.correct
            ? "Correct. " +
              (done.length === lessons.length
                ? "You completed this lab."
                : "You identified the right control.")
            : "Try again. Revisit the lesson or inspect the diagram.";
        if (quizResult === l.correct && step < lessons.length - 1) {
          const b = document.createElement("button");
          b.className = "btn small blue";
          b.textContent = "Next lesson";
          b.onclick = () => go(step + 1);
          panel.append(b);
        }
      }
    } else if (tab === "Terminal") {
      panel.querySelector("code").textContent = l.cmd;
      const log = panel.querySelector("pre");
      log.textContent = term.join("\n");
      log.scrollTop = log.scrollHeight;
      panel.querySelector("form").onsubmit = (e) => {
        e.preventDefault();
        const input = panel.querySelector("input"),
          cmd = input.value.trim().toLowerCase();
        if (!cmd) return;
        input.value = "";
        if (cmd === "clear") term = [];
        else {
          term.push(
            "$ " + cmd,
            cmd === "help"
              ? Object.keys(outputs)
                  .concat(
                    cases.map((item) => item.cmd),
                    ["help", "clear"],
                  )
                  .join("\n")
              : Object.hasOwn(outputs, cmd)
                ? outputs[cmd]
                : caseReport(cmd),
          );
          if (cmd.startsWith("inspect ") && devices[cmd.slice(8)]) {
            view.setSelected(cmd.slice(8));
            showDevice(cmd.slice(8));
          }
        }
        log.textContent = term.join("\n");
        log.scrollTop = log.scrollHeight;
      };
    } else {
      panel.querySelector("h3").textContent = l.name;
      panel.querySelector("p").textContent = l.note || foundationNotes[step];
      const link = panel.querySelector("a");
      link.href = l.source;
      link.textContent = "Read the lesson reference";
      panel.querySelector(".activity").textContent =
        activity.slice(-3).join(" · ") ||
        "Your device inspections and lesson completions will appear here.";
    }
  }
  draw();
  if (user)
    api("progress")
      .then((r) => {
        done = r.steps;
        draw();
      })
      .catch((e) => toast(e.message));
  return () => {
    disposed = true;
    view.destroy();
  };
}
