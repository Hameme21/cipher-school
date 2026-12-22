import { network, osi, dns, firewall } from "./transport.js";
import { cryptoLab, auth, phishing, web } from "./protection.js";
import { soc, forensics, incident } from "./response.js";
import { mountModel } from "../../viewer.js";
export const simulations = {
  network,
  osi,
  dns,
  firewall,
  crypto: cryptoLab,
  auth,
  phishing,
  web,
  soc,
  forensics,
  incident,
};
export function mountSimulation(host, id) {
  const sim = simulations[id],
    settings = Object.fromEntries(
      sim.controls.map((c) => [c.id, c.choices[0][0]]),
    );
  host.replaceChildren(
    document.querySelector("#sim-exhibit").content.cloneNode(true),
  );
  const el = (s) => host.querySelector(s),
    make = (tag, text) => {
      const n = document.createElement(tag);
      n.textContent = text;
      return n;
    };
  let index = 0,
    playing = false,
    speed = 1,
    timer = 0,
    passed = new Set(),
    visible = true;
  let frames = sim.frames(settings);
  el("h3").textContent = sim.title;
  el(".sim-objective").textContent = sim.objective;
  const source = el(".sim-reference");
  source.href = sim.reference[1];
  source.textContent = sim.reference[0];
  if (sim.exhibit) {
    el(".example-record").textContent = sim.exhibit.lines.join("\n");
    el(".example-record").hidden = false;
  }
  function inspect(id) {
    const part = sim.parts.find((p) => p.id === id);
    if (!part) return;
    el(".part-info").textContent = part.name + " · " + part.note;
    el(".part-select").value = id;
    model.setSelected(id);
  }
  const model = mountModel(el(".exhibit-stage"), {
    name: id,
    playing: false,
    onSelect: inspect,
  });
  for (const part of sim.parts)
    el(".part-select").add(new Option(part.name, part.id));
  el(".part-select").onchange = (e) => inspect(e.target.value);
  function stop() {
    playing = false;
    clearTimeout(timer);
    model.setPlaying(false);
    el("[data-play]").textContent = "Start";
  }
  function show() {
    const f = frames[index];
    el(".sim-step").textContent = "STEP " + (index + 1) + " / " + frames.length;
    el(".sim-title").textContent = f.title;
    el(".step-note").textContent = f.note;
    el(".step-record").textContent = f.record;
    let previous = frames
      .slice(0, index)
      .reverse()
      .find((prior) => prior.part !== f.part);
    model.setStage({ from: previous?.part, to: f.part, state: f.state });
    inspect(f.part);
    el("[data-next]").disabled = index === frames.length - 1;
    el(".sim-checks").hidden = index !== frames.length - 1;
  }
  function schedule() {
    clearTimeout(timer);
    model.setPlaying(playing && visible && !document.hidden);
    if (!playing || !visible || document.hidden) return;
    timer = setTimeout(() => {
      if (index === frames.length - 1) {
        stop();
        return;
      }
      index++;
      show();
      schedule();
    }, 2600 / speed);
  }
  function checkpoints() {
    const box = el(".sim-checks");
    box.replaceChildren();
    const checks = sim.checks(settings);
    checks.forEach((check, i) => {
      const field = make("fieldset", "");
      field.append(make("legend", check.prompt));
      check.choices.forEach((choice, j) => {
        const label = make("label", ""),
          input = document.createElement("input");
        input.type = check.type === "multi" ? "checkbox" : "radio";
        input.name = "checkpoint-" + i;
        input.value = j;
        label.append(input, document.createTextNode(choice));
        field.append(label);
      });
      const b = make("button", check.submit || "Check decision");
      b.className = "btn outline small";
      const msg = make("p", "");
      msg.setAttribute("role", "status");
      b.onclick = () => {
        const picked = [...field.querySelectorAll("input:checked")].map((n) =>
          Number(n.value),
        );
        const correct = [].concat(check.correct);
        const ok =
          picked.length === correct.length &&
          correct.every((n) => picked.includes(n));
        msg.textContent = ok ? check.success : check.hint;
        if (ok) {
          passed.add(i);
          field.disabled = true;
          if (passed.size === checks.length) {
            msg.textContent += " Simulation complete.";
            host.dispatchEvent(
              new CustomEvent("simulationcomplete", {
                bubbles: true,
                detail: { topicId: id },
              }),
            );
          }
        }
      };
      field.append(b, msg);
      box.append(field);
    });
  }
  function reset() {
    stop();
    index = 0;
    passed.clear();
    model.reset();
    frames = sim.frames(settings);
    checkpoints();
    show();
  }
  for (const c of sim.controls) {
    const label = make("label", c.label),
      input = document.createElement("select");
    for (const [value, title] of c.choices) input.add(new Option(title, value));
    input.onchange = () => {
      settings[c.id] = input.value;
      reset();
    };
    label.append(input);
    el(".scenario-options").append(label);
  }
  function play() {
    if (index === frames.length - 1) reset();
    playing = true;
    el("[data-play]").textContent = "Pause";
    schedule();
  }
  el("[data-play]").onclick = () => (playing ? stop() : play());
  el("[data-reset-sim]").onclick = reset;
  el("[data-replay]").onclick = () => {
    reset();
    play();
  };
  el("[data-next]").onclick = () => {
    stop();
    index = Math.min(index + 1, frames.length - 1);
    show();
  };
  el("[data-speed]").onchange = (e) => {
    speed = Number(e.target.value);
    model.setSpeed(speed);
    schedule();
  };
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  visibility.observe(host);
  document.addEventListener("visibilitychange", schedule);
  reset();
  return () => {
    stop();
    visibility.disconnect();
    document.removeEventListener("visibilitychange", schedule);
    model.destroy();
    host.replaceChildren();
  };
}
