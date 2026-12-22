// Load the renderer only when a visible scene can use it.
export function mountModel(
  host,
  { name, playing = true, speed = 1, onSelect } = {},
) {
  const poster = document.createElement("img");
  poster.className = "scene-poster";
  poster.alt =
    name === "hero"
      ? "Cyber defense campus with a central shield, server racks, and connected workstations"
      : name + " simulation overview";
  poster.src = "/assets/images/" + name + ".webp";
  host.dataset.view = "poster";
  host.append(poster);
  let instance,
    loading = false,
    dead = false,
    visible = false,
    selected = null,
    stage = null;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const lowPower =
    navigator.connection?.saveData ||
    (navigator.deviceMemory && navigator.deviceMemory < 3);
  function sync() {
    instance?.setPlaying(
      Boolean(playing && visible && !document.hidden && !motion.matches),
    );
    if (
      dead ||
      loading ||
      instance ||
      !visible ||
      document.hidden ||
      lowPower ||
      motion.matches
    )
      return;
    loading = true;
    import("/vendor/renderer.js")
      .then(async ({ createScene }) => {
        if (dead) return;
        const model = await createScene(host, name, onSelect);
        if (dead) {
          model.destroy();
          return;
        }
        instance = model;
        host.dataset.view = "webgl";
        poster.hidden = true;
        instance.setSpeed(speed);
        if (stage) instance.setStage(stage);
        instance.setSelected(selected);
        sync();
      })
      .catch(() => {
        if (!dead) host.dataset.view = "poster";
      });
  }
  const observer = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    sync();
  });
  observer.observe(host);
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", sync);
  return {
    setPlaying(value) {
      playing = value;
      sync();
    },
    setSpeed(value) {
      speed = value;
      instance?.setSpeed(value);
    },
    setSelected(value) {
      selected = value;
      instance?.setSelected(value);
    },
    setStage(value) {
      stage = value;
      instance?.setStage(value);
    },
    reset() {
      instance?.reset();
    },
    destroy() {
      dead = true;
      observer.disconnect();
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      instance?.destroy();
      poster.remove();
    },
  };
}
