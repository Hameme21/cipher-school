import { icon } from "./icons.js";
import { mountLab } from "./lab.js";

const find = (selector) => document.querySelector(selector);
const dialog = find("#auth");
let student = null;
let closeLab;
let toastTimer;
let historyVersion = 0;

async function api(path, data) {
  const options = data
    ? {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }
    : {};
  const response = await fetch("/api/" + path, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Please try again.");
  return result;
}
function toast(message) {
  const notice = find("#toast");
  notice.textContent = message;
  notice.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => notice.classList.remove("visible"), 4000);
}
function showAuth(mode) {
  const demo = mode === "demo";
  const action = demo ? "login" : mode;
  const formBody = find("#auth-body");
  formBody.replaceChildren(
    find("#" + action + "-form").content.cloneNode(true),
  );
  const form = formBody.querySelector("form");
  formBody.querySelector(".dialog-x").onclick = () => dialog.close();
  formBody.querySelector(".auth-switch button").onclick = () =>
    showAuth(action === "signup" ? "login" : "signup");
  form.onsubmit = async (event) => {
    event.preventDefault();
    const button = form.querySelector("[type=submit]");
    button.disabled = true;
    try {
      const result = await api(action, Object.fromEntries(new FormData(form)));
      student = result.user;
      dialog.close();
      if (location.hash !== "#school") location.hash = "school";
      render();
    } catch (error) {
      form.querySelector(".error").textContent = error.message;
    } finally {
      button.disabled = false;
    }
  };
  if (!dialog.open) dialog.showModal();
  if (demo) {
    form.elements.email.value = find("#demo-email").textContent;
    form.elements.password.value = find("#demo-password").textContent;
    form.requestSubmit();
  } else form.querySelector("input").focus();
}
document
  .querySelectorAll("[data-auth]")
  .forEach((button) => (button.onclick = () => showAuth(button.dataset.auth)));
find("#logout").onclick = async () => {
  try {
    await api("logout", {});
    student = null;
    find("#request").reset();
    render();
    toast("You are logged out.");
  } catch (error) {
    toast(error.message);
  }
};
dialog.addEventListener("click", (event) => {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  )
    dialog.close();
});

const assessment = find("#request");
async function loadHistory() {
  const version = ++historyVersion;
  const visible = student && student.id !== "school-demo";
  find("#history").hidden = !visible;
  const list = find("#request-list");
  list.replaceChildren();
  if (!visible) return;
  try {
    const { requests } = await api("requests");
    if (version !== historyVersion) return;
    if (!requests.length) list.textContent = "No assessment requests yet.";
    for (const request of requests) {
      const row = find("#request-row").content.cloneNode(true);
      row.querySelector("strong").textContent = request.website;
      row.querySelector("time").textContent = new Date(
        request.created,
      ).toLocaleDateString();
      list.append(row);
    }
  } catch (error) {
    if (version === historyVersion) list.textContent = error.message;
  }
}
assessment.onsubmit = async (event) => {
  event.preventDefault();
  const button = assessment.querySelector("button");
  button.disabled = true;
  find("#receipt").textContent = "";
  assessment.querySelector(".error").textContent = "";
  try {
    const data = Object.fromEntries(new FormData(assessment));
    data.authorized = assessment.elements.authorized.checked;
    const receipt = await api("requests", data);
    find("#receipt").textContent =
      "Request saved for " +
      receipt.website +
      ". Your reference is " +
      receipt.id +
      ".";
    await loadHistory();
  } catch (error) {
    assessment.querySelector(".error").textContent = error.message;
  } finally {
    button.disabled = false;
  }
};
find("#service-command").onsubmit = async (event) => {
  event.preventDefault();
  const input = find("#svc-input"),
    button = event.currentTarget.querySelector("button"),
    output = find("#service-output");
  const command = input.value.trim();
  if (!command || button.disabled) return;
  input.value = "";
  if (command.toLowerCase() === "clear") {
    output.textContent = "";
    return;
  }
  output.textContent += "\n\n$ " + command + "\n";
  input.disabled = button.disabled = true;
  try {
    output.textContent += (
      await api("terminal", {
        command,
        website: assessment.elements.website.value,
      })
    ).output;
  } catch (error) {
    output.textContent += error.message;
  } finally {
    input.disabled = button.disabled = false;
    input.focus();
    output.scrollTop = output.scrollHeight;
  }
};

const artwork = find(".hero-art"),
  motion = find(".motion-btn");
motion.onclick = () => {
  const paused = artwork.classList.toggle("paused");
  motion.innerHTML = icon(paused ? "play" : "pause", 13);
  motion.title = motion.ariaLabel = paused
    ? "Play campus animation"
    : "Pause campus animation";
  motion.setAttribute("aria-pressed", String(paused));
};
artwork.onpointermove = (event) => {
  if (
    artwork.classList.contains("paused") ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  const rect = artwork.getBoundingClientRect();
  artwork.style.setProperty(
    "--rx",
    ((event.clientY - rect.top) / rect.height - 0.5) * -4 + "deg",
  );
  artwork.style.setProperty(
    "--ry",
    ((event.clientX - rect.left) / rect.width - 0.5) * 5 + "deg",
  );
};
artwork.onpointerleave = () => {
  artwork.style.removeProperty("--rx");
  artwork.style.removeProperty("--ry");
};

function render() {
  closeLab?.();
  closeLab = null;
  const [path, sub] = location.hash.slice(1).split("/");
  const pages = [...document.querySelectorAll("[data-page]")];
  const route = pages.some((page) => page.dataset.page === path)
    ? path
    : "home";
  for (const page of pages) page.hidden = page.dataset.page !== route;
  document
    .querySelectorAll("[data-guest]")
    .forEach((el) => (el.hidden = Boolean(student)));
  document
    .querySelectorAll("[data-member]")
    .forEach((el) => (el.hidden = !student));
  find(".student-name").textContent = student?.name || "";
  for (const link of document.querySelectorAll("#nav a")) {
    const active = link.hash === "#" + route;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.title = route[0].toUpperCase() + route.slice(1) + " · CipherSchool";
  document.body.classList.remove("nav-open");
  find("#mobile-nav").setAttribute("aria-expanded", "false");
  if (route === "home" || (route === "school" && student)) {
    closeLab = mountLab(find("#" + route + "-lab"), {
      user: student,
      api,
      toast,
    });
  }
  if (route === "services") loadHistory();
  if (route === "about" && sub === "blog")
    requestAnimationFrame(() => find("#journal").scrollIntoView());
}
find("#mobile-nav").onclick = () =>
  find("#mobile-nav").setAttribute(
    "aria-expanded",
    String(document.body.classList.toggle("nav-open")),
  );
find(".skip").onclick = (event) => {
  event.preventDefault();
  find("#content").focus();
};
window.addEventListener("hashchange", () => {
  render();
  window.scrollTo(0, 0);
});
render();
api("session")
  .then((result) => {
    if (result.user) {
      student = result.user;
      render();
    }
  })
  .catch(() => toast("Account services are unavailable."));
