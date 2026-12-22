import { mountLab, lessons } from "./lab.js";
import { modules } from "./curriculum.js";
import { mountSimulation, simulations } from "./js/simulations/index.js";
const paths = ["Foundations", "Access & web", "Security operations"];
const element = (tag, value, cls) => {
  const n = document.createElement(tag);
  if (value != null) n.textContent = value;
  if (cls) n.className = cls;
  return n;
};
export function mountSchool(lab, { user, api, toast, initialPath }) {
  const dashboard = document.querySelector("#student-dashboard"),
    explorer = document.querySelector("#explorer"),
    choice = explorer.querySelector("select"),
    tabs = [...document.querySelectorAll(".workspace-tabs button")];
  const filter = paths.find((p) => encodeURIComponent(p) === initialPath);
  let activePath = filter || "All paths",
    record = { steps: [], scores: [], recent: [] },
    lesson = 0,
    sim = "network",
    disposeView,
    view = "overview",
    disposed = false,
    version = 0;
  choice.replaceChildren();
  for (const [id, data] of Object.entries(simulations))
    choice.add(new Option(data.title, id));
  function openSim(id) {
    sim = id;
    activate("exhibits");
  }
  function openLesson(i) {
    lesson = i;
    activate("lesson");
    lab.scrollIntoView({ block: "start" });
  }
  function renderDashboard() {
    dashboard.replaceChildren();
    const count = record.steps.length,
      next = modules.findIndex((m, i) => !record.steps.includes(i));
    const stats = element("div", null, "dashboard-stats");
    const mean = record.scores.length
      ? Math.round(
          (record.scores.reduce((n, r) => n + r.best, 0) * 50) /
            record.scores.length,
        ) + "%"
      : "—";
    for (const [label, value] of [
      ["Lessons complete", count + " / 12"],
      [
        "Scored quizzes passed",
        record.scores.filter((r) => r.best === 2).length,
      ],
      ["Average best score", mean],
      ["Modules remaining", 12 - count],
    ]) {
      const card = element("div", null, "dashboard-stat");
      card.append(element("span", label), element("strong", value));
      stats.append(card);
    }
    dashboard.append(stats);
    const progress = element("progress");
    progress.max = 12;
    progress.value = count;
    progress.ariaLabel = "Overall learning progress";
    dashboard.append(progress);
    const cont = element("div", null, "continue-card");
    const txt = element("div");
    txt.append(
      element(
        "small",
        next < 0 ? "PATH COMPLETE" : "RECOMMENDED NEXT LESSON",
        "tinylabel",
      ),
      element("h3", lessons[next < 0 ? 0 : next].title),
    );
    const resume = element(
      "button",
      next < 0 ? "Review lessons" : "Continue learning",
      "btn blue",
    );
    resume.onclick = () => openLesson(next < 0 ? 0 : next);
    cont.append(txt, resume);
    dashboard.append(cont);
    const filters = element("div", null, "path-filter");
    filters.ariaLabel = "Filter modules";
    for (const name of ["All paths", ...paths]) {
      const b = element("button", name);
      b.setAttribute("aria-pressed", String(activePath === name));
      b.onclick = () => {
        activePath = name;
        renderDashboard();
      };
      filters.append(b);
    }
    dashboard.append(filters);
    const grid = element("div", null, "module-grid");
    modules.forEach((m, i) => {
      if (activePath !== "All paths" && m.path !== activePath) return;
      const b = element("button", null, "module-card");
      const scored = record.scores.find((r) => r.step === i),
        complete = record.steps.includes(i);
      b.append(
        element("small", m.path, "tinylabel"),
        element("h3", lessons[i].name),
        element("p", m.objective),
        element(
          "span",
          m.level +
            " · " +
            m.minutes +
            " min · " +
            (scored
              ? "Best " + scored.best + "/2"
              : complete
                ? "Completed"
                : "Start lesson"),
          "module-meta",
        ),
      );
      b.onclick = () => openLesson(i);
      grid.append(b);
    });
    dashboard.append(grid);
    const records = element("section", null, "learning-record");
    records.append(element("h3", "Recent quiz activity"));
    if (!record.recent.length)
      records.append(
        element("p", "Submit a quiz to record a score and date here."),
      );
    for (const r of record.recent)
      records.append(
        element(
          "p",
          lessons[r.step].name +
            " · " +
            r.score +
            "/2 · " +
            new Date(r.submitted_at).toLocaleString(),
        ),
      );
    records.append(element("h3", "Path achievements"));
    for (const path of paths) {
      const ids = modules.flatMap((m, i) => (m.path === path ? [i] : [])),
        n = ids.filter((i) => record.steps.includes(i)).length;
      records.append(
        element(
          "span",
          path + " · " + (n === ids.length ? "Complete" : n + "/" + ids.length),
          "achievement",
        ),
      );
    }
    dashboard.append(records);
  }
  function activate(target) {
    disposeView?.();
    disposeView = null;
    view = target;
    dashboard.hidden = view !== "overview";
    lab.hidden = view !== "lesson";
    explorer.hidden = view !== "exhibits";
    tabs.forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.view === view)),
    );
    if (view === "overview") renderDashboard();
    if (view === "lesson")
      disposeView = mountLab(lab, {
        user,
        api,
        toast,
        initialStep: lesson,
        onRecord: (r) => {
          if (disposed) return;
          version++;
          record = r;
          if (view === "overview") renderDashboard();
        },
        onSimulation: openSim,
      });
    if (view === "exhibits") {
      choice.value = sim;
      disposeView = mountSimulation(
        explorer.querySelector("#simulation-host"),
        sim,
      );
    }
  }
  tabs.forEach((b) => (b.onclick = () => activate(b.dataset.view)));
  choice.onchange = () => openSim(choice.value);
  activate("overview");
  const requestVersion = version;
  api("quiz")
    .then((r) => {
      if (disposed || requestVersion !== version) return;
      record = r;
      if (view === "overview") renderDashboard();
    })
    .catch((e) => toast(e.message));
  return () => {
    disposed = true;
    disposeView?.();
    tabs.forEach((b) => (b.onclick = null));
    choice.onchange = null;
    dashboard.replaceChildren();
    lab.replaceChildren();
  };
}
