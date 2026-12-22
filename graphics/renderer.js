import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export async function createScene(host, name, onSelect) {
  const canvas = document.createElement("canvas");
  const options = { alpha: true, antialias: true, powerPreference: "low-power" };
  const context = canvas.getContext("webgl2", options);
  if (!context) throw new Error("WebGL is unavailable");
  const renderer = new THREE.WebGLRenderer({ canvas, context, ...options });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  let gltf;
  try {
    gltf = await new GLTFLoader().loadAsync("/assets/models/" + name + ".glb");
  } catch (error) {
    renderer.dispose();
    renderer.forceContextLoss();
    throw error;
  }
  const world = new THREE.Scene(),
    model = gltf.scene;
  world.add(model, new THREE.HemisphereLight(0xbdd9ff, 0x324370, 2.2));
  const key = new THREE.DirectionalLight(0xffffff, 3.2);
  key.position.set(-5, 9, 7);
  world.add(key);
  const rim = new THREE.DirectionalLight(0x4faeff, 3.4);
  rim.position.set(7, 6, -5);
  world.add(rim);
  const mixer = new THREE.AnimationMixer(model);
  for (const clip of gltf.animations) mixer.clipAction(clip).play();
  model.updateWorldMatrix(true, true);
  const bounds = new THREE.Box3().setFromObject(model),
    center = bounds.getCenter(new THREE.Vector3()),
    size = bounds.getSize(new THREE.Vector3());
  let camera = gltf.cameras[0]?.clone();
  if (camera) {
    gltf.cameras[0].matrixWorld.decompose(
      camera.position,
      camera.quaternion,
      camera.scale,
    );
  } else {
    camera = new THREE.PerspectiveCamera(35, 1, 0.01, 1000);
    camera.position
      .copy(center)
      .add(
        new THREE.Vector3(1, 0.8, 1.35)
          .normalize()
          .multiplyScalar(Math.max(size.x, size.y, size.z) * 2.3),
      );
    camera.lookAt(center);
  }
  const base = camera.position.clone(),
    orientation = camera.quaternion.clone(),
    offset = new THREE.Vector2();
  const baseHeight = camera.isOrthographicCamera
    ? camera.top - camera.bottom
    : 0;
  const baseWidth = camera.isOrthographicCamera
    ? camera.right - camera.left
    : 0;
  canvas.className = "scene-canvas";
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  const ray = new THREE.Raycaster();
  let frame = 0,
    last = 0,
    playing = false,
    speed = 1,
    disposed = false,
    outline = null;
  const devices = new Map();
  model.traverse((obj) => {
    if (obj.userData.part) devices.set(obj.userData.part, obj);
    if (name !== "hero" && obj.name.startsWith("packet-hop-"))
      obj.visible = false;
  });
  const signal = new THREE.Mesh(
    new THREE.SphereGeometry(0.105, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0x62fcfa }),
  );
  const line = new THREE.Line(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({
      color: 0x43cbdc,
      transparent: true,
      opacity: 0.76,
    }),
  );
  world.add(signal, line);
  signal.visible = false;
  line.visible = false;
  let trail = null,
    phase = 0,
    decision = "normal";
  function setStage({ from, to, state }) {
    decision = state;
    phase = 0;
    trail = null;
    signal.visible = line.visible = false;
    const start = devices.get(from),
      end = devices.get(to);
    if (start && end && start !== end) {
      const a = new THREE.Box3()
        .setFromObject(start)
        .getCenter(new THREE.Vector3());
      const b = new THREE.Box3()
        .setFromObject(end)
        .getCenter(new THREE.Vector3());
      const mid = a.clone().lerp(b, 0.5);
      mid.y += 0.48;
      trail = new THREE.QuadraticBezierCurve3(a, mid, b);
      line.geometry.dispose();
      line.geometry = new THREE.BufferGeometry().setFromPoints(
        trail.getPoints(32),
      );
      const color = state === "block" ? 0xff8855 : 0x62fcfa;
      line.material.color.setHex(color);
      signal.material.color.setHex(color);
      signal.position.copy(playing ? a : b);
      signal.visible = line.visible = true;
    }
    paint();
  }
  function paint() {
    if (!disposed) renderer.render(world, camera);
  }
  function resize() {
    const w = Math.max(host.clientWidth, 1),
      h = Math.max(host.clientHeight, 1);
    renderer.setSize(w, h, false);
    const ratio = w / h;
    if (camera.isOrthographicCamera) {
      const framedHeight = Math.max(baseHeight, baseWidth / ratio);
      camera.top = framedHeight / 2;
      camera.bottom = -camera.top;
      camera.right = (framedHeight * ratio) / 2;
      camera.left = -camera.right;
    } else camera.aspect = ratio;
    camera.updateProjectionMatrix();
    paint();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  function tick(time) {
    frame = 0;
    if (!playing || disposed) return;
    const delta = Math.min((time - (last || time)) / 1000, 0.08) * speed;
    mixer.update(delta);
    last = time;
    if (trail) {
      phase = Math.min(1, phase + delta * 0.8);
      trail.getPoint(phase, signal.position);
    }
    outline?.update();
    if (name === "hero") {
      camera.position
        .copy(base)
        .add(new THREE.Vector3(offset.x * 0.13, offset.y * 0.08, 0));
      camera.quaternion.copy(orientation);
      camera.rotateY(offset.x * 0.012);
      camera.rotateX(-offset.y * 0.008);
    }
    paint();
    frame = requestAnimationFrame(tick);
  }
  function pointer(e) {
    const r = canvas.getBoundingClientRect();
    return new THREE.Vector2(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      1 - ((e.clientY - r.top) / r.height) * 2,
    );
  }
  canvas.onpointermove = (e) => offset.copy(pointer(e));
  canvas.onpointerleave = () => offset.set(0, 0);
  canvas.onclick = (e) => {
    if (!onSelect) return;
    ray.setFromCamera(pointer(e), camera);
    for (const hit of ray.intersectObject(model, true)) {
      let obj = hit.object;
      while (obj) {
        if (obj.userData.part) {
          onSelect(obj.userData.part);
          return;
        }
        obj = obj.parent;
      }
    }
  };
  function highlight(id) {
    if (outline) {
      world.remove(outline);
      outline.geometry.dispose();
      outline.material.dispose();
      outline = null;
    }
    if (id)
      model.traverse((obj) => {
        if (!outline && obj.userData.part === id) {
          outline = new THREE.BoxHelper(
            obj,
            decision === "block" ? 0xff8855 : 0x48e7ed,
          );
          world.add(outline);
        }
      });
    paint();
  }
  return {
    setPlaying(value) {
      playing = value;
      last = 0;
      if (frame) cancelAnimationFrame(frame);
      frame = playing ? requestAnimationFrame(tick) : 0;
    },
    setSpeed(n) {
      speed = n;
    },
    setSelected: highlight,
    setStage,
    reset() {
      mixer.setTime(0);
      paint();
    },
    destroy() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      signal.geometry.dispose();
      signal.material.dispose();
      line.geometry.dispose();
      line.material.dispose();
      highlight(null);
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      const materials = new Set(),
        geometries = new Set(),
        textures = new Set();
      model.traverse((o) => {
        if (o.geometry) geometries.add(o.geometry);
        if (o.material) for (const m of [].concat(o.material)) materials.add(m);
      });
      for (const m of materials) {
        for (const v of Object.values(m)) if (v?.isTexture) textures.add(v);
        m.dispose();
      }
      for (const t of textures) {
        t.dispose();
        t.source?.data?.close?.();
      }
      for (const g of geometries) g.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
