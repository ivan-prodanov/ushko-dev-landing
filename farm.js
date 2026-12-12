// The agent farm: a small floating island where every agent is busy with a job, Ushko listens
// with its dish, and Jenkins, Gerrit and Jira stand at the edge. It plays Ushko's point on a loop,
// slowly enough to follow without reading a word: an agent hands Ushko the wait and goes straight
// on to its next job; signals fly to the dish while it works; and the news comes back to that same
// agent the moment it lands.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const COL = {
  island: 0xfdf9ff, row: 0xf1eaff, pod: 0x9c95f2, podBack: 0xffb04f, podGlow: 0xff7a1a,
  eye: 0x241d52, white: 0xffffff, coral: 0xff5468, jenkins: 0xffb238, gerrit: 0x16c9a6, jira: 0x4a82ff, plum: 0xc276f0,
};
// A job is a little glass cube over an agent's head that fills as the work gets done.
const JOB_COLORS = [COL.jenkins, COL.gerrit, COL.jira, COL.plum];
const SRC = {
  jenkins: { name: "Jenkins", what: "builds", color: COL.jenkins, pos: new THREE.Vector3(-5.6, 0, -3.5) },
  gerrit: { name: "Gerrit", what: "code reviews", color: COL.gerrit, pos: new THREE.Vector3(2.4, 0, -4.3) },
  jira: { name: "Jira", what: "tickets", color: COL.jira, pos: new THREE.Vector3(6.1, 0, -2.2) },
};
const DISH_POS = new THREE.Vector3(-1.5, 0, -1.2);
const HOME = new THREE.Vector3(0, 0.4, 0.4);
const CUBE_Y = 1.82;
// Back row first; the story's three agents stand in the front row, where their words have room.
const NAMES = ["Planner", "Scout", "Dispatcher", "Builder", "CI Probe", "Tester",
  "Writer", "Analyst", "Fixer", "Porter", "Merger", "Linter",
  "Doc Writer", "Implementer", "Triage", "Reviewer", "Architect", "Release"];

const ease = {
  inOut: (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  outBack: (t) => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};

function texture(draw, size = 128) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const radial = () => texture((g, s) => {
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.28, "rgba(255,255,255,.5)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, s, s);
});
// "Done": a white badge with a green tick.
const tick = () => texture((g) => {
  g.fillStyle = "#fff";
  g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#1fbf75"; g.lineWidth = 15; g.lineCap = "round"; g.lineJoin = "round";
  g.beginPath(); g.moveTo(39, 66); g.lineTo(57, 83); g.lineTo(90, 47); g.stroke();
});

export function createFarm(canvas, overlay, { onStep = () => {}, reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 300);

  // ---- light: a low dawn sun, a lavender sky ------------------------------------------------
  scene.add(new THREE.HemisphereLight(0xdcd6ff, 0xffc9b4, 1.25));
  const sun = new THREE.DirectionalLight(0xfff1e2, 2.4);
  sun.position.set(9, 15, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 });
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xbfb2ff, 0.9);
  rim.position.set(-12, 5, -10);
  scene.add(rim);

  const world = new THREE.Group();
  scene.add(world);
  const glowTex = radial();
  const tickTex = tick();

  // ---- the island -----------------------------------------------------------------------------
  const island = new THREE.Mesh(new RoundedBoxGeometry(16, 1.6, 12, 6, 0.7), new THREE.MeshStandardMaterial({ color: COL.island, roughness: 0.82 }));
  island.position.y = -0.8;
  island.receiveShadow = true;
  world.add(island);
  const under = new THREE.Mesh(new RoundedBoxGeometry(14.4, 1.4, 10.4, 6, 0.7), new THREE.MeshStandardMaterial({ color: 0xe9e0ff, roughness: 0.9 }));
  under.position.y = -1.9;
  world.add(under);
  const rowMat = new THREE.MeshStandardMaterial({ color: COL.row, roughness: 0.9 });
  for (let r = 0; r < 3; r++) {
    const row = new THREE.Mesh(new RoundedBoxGeometry(13.2, 0.16, 1.5, 3, 0.07), rowMat);
    row.position.set(0.2, 0.02, 1.25 + r * 1.75);
    row.receiveShadow = true;
    world.add(row);
  }

  // ---- the agents, each with a job over its head ---------------------------------------------------
  const podGeo = new RoundedBoxGeometry(1.1, 0.95, 1.1, 5, 0.32);
  const eyeGeo = new THREE.SphereGeometry(0.075, 18, 12);
  const eyeMat = new THREE.MeshBasicMaterial({ color: COL.eye });
  const CUBE = 0.72, CORE = CUBE - 0.12;
  const glassGeo = new RoundedBoxGeometry(CUBE, CUBE, CUBE, 3, 0.15);
  const coreGeo = new RoundedBoxGeometry(CORE, CORE, CORE, 3, 0.1);
  coreGeo.translate(0, CORE / 2, 0); // grows from the bottom up, like a glass filling
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.34, roughness: 0.08, depthWrite: false });
  const podColor = new THREE.Color(COL.pod), backColor = new THREE.Color(COL.podBack), glowColor = new THREE.Color(COL.podGlow);
  const pods = [];
  let n = 0;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 6; c++) {
      const g = new THREE.Group();
      g.position.set(-5.1 + c * 2.06, 0.1, 1.25 + r * 1.75);
      const inner = new THREE.Group();
      g.add(inner);
      const mat = new THREE.MeshStandardMaterial({ color: podColor.clone(), roughness: 0.36, emissive: 0x000000 });
      const body = new THREE.Mesh(podGeo, mat);
      body.position.y = 0.475;
      body.castShadow = true;
      body.receiveShadow = true;
      inner.add(body);
      const eyes = [-0.21, 0.21].map((dx) => {
        const e = new THREE.Mesh(eyeGeo, eyeMat);
        e.position.set(dx, 0.56, 0.57);
        inner.add(e);
        return e;
      });
      const cube = new THREE.Group();
      cube.position.y = CUBE_Y;
      cube.rotation.y = Math.random() * 6;
      const coreMat = new THREE.MeshStandardMaterial({ color: COL.jira, roughness: 0.28, emissive: COL.jira, emissiveIntensity: 0.32 });
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.y = -CORE / 2;
      core.castShadow = true;
      cube.add(core, new THREE.Mesh(glassGeo, glassMat));
      cube.scale.setScalar(0.0001);
      g.add(cube);
      world.add(g);
      pods.push({ g, inner, mat, eyes, cube, core, coreMat, name: NAMES[n++], a: 0, target: 0, jump: -1, look: 0,
        phase: Math.random() * 6, blink: Math.random() * 4, job: null, nextJob: Math.random() * 2, story: false });
    }
  }
  const pod = (name) => pods.find((p) => p.name === name);
  // A coral ring on the ground marks the agent the story is about.
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 72), new THREE.MeshBasicMaterial({ color: COL.coral, transparent: true, opacity: 0, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.13;
  world.add(halo);
  let haloOn = 0, haloTarget = 0;

  // ---- Ushko: the dish --------------------------------------------------------------------------
  const white = new THREE.MeshStandardMaterial({ color: COL.white, roughness: 0.42 });
  const dish = new THREE.Group();
  dish.position.copy(DISH_POS);
  dish.scale.setScalar(1.22);
  world.add(dish);
  const coralMat = new THREE.MeshStandardMaterial({ color: COL.coral, roughness: 0.35 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.82, 0.46, 48), coralMat);
  base.position.y = 0.23;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 1.5, 32), white);
  mast.position.y = 1.2;
  for (const m of [base, mast]) { m.castShadow = true; m.receiveShadow = true; dish.add(m); }
  const head = new THREE.Group();
  head.position.y = 1.95;
  dish.add(head);
  const pivot = new THREE.Group();
  pivot.rotation.x = 0.68;
  head.add(pivot);
  const bowlPts = [];
  for (let i = 0; i <= 24; i++) { const r = (1.55 * i) / 24; bowlPts.push(new THREE.Vector2(r, 0.58 * Math.pow(r / 1.55, 2))); }
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlPts, 64), new THREE.MeshStandardMaterial({ color: COL.white, roughness: 0.35, side: THREE.DoubleSide }));
  bowl.castShadow = true;
  pivot.add(bowl);
  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.07, 14, 96), coralMat);
  rimRing.rotation.x = Math.PI / 2;
  rimRing.position.y = 0.58;
  pivot.add(rimRing);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 12), white);
  boom.position.y = 0.55;
  pivot.add(boom);
  const tipMat = new THREE.MeshStandardMaterial({ color: COL.coral, emissive: COL.coral, emissiveIntensity: 0.6, roughness: 0.3 });
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), tipMat);
  tip.position.y = 1.12;
  pivot.add(tip);
  const tipGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: COL.coral, transparent: true, depthWrite: false, opacity: 0.55 }));
  tipGlow.scale.setScalar(1.3);
  tip.add(tipGlow);
  let dishYaw = 0.5, dishYawTarget = 0.5, dishKick = 0;
  const tipWorld = () => tip.getWorldPosition(new THREE.Vector3()).sub(world.position);

  // ---- the sources: three small towers at the edge -------------------------------------------
  const emitters = {};
  {
    const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 });
    // Jenkins: a little stacked building.
    const j = new THREE.Group();
    j.position.copy(SRC.jenkins.pos);
    const j1 = new THREE.Mesh(new RoundedBoxGeometry(1.4, 1.1, 1.4, 4, 0.18), mat(0xffd08a));
    j1.position.y = 0.55;
    const j2 = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.9, 1.0, 4, 0.16), mat(COL.jenkins));
    j2.position.y = 1.55;
    for (const m of [j1, j2]) { m.castShadow = true; m.receiveShadow = true; j.add(m); }
    world.add(j);
    emitters.jenkins = new THREE.Vector3(SRC.jenkins.pos.x, 2.3, SRC.jenkins.pos.z);
    // Gerrit: a slim tower with a floating ring.
    const g = new THREE.Group();
    g.position.copy(SRC.gerrit.pos);
    const g1 = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, 2.2, 40), mat(0x9fe9d9));
    g1.position.y = 1.1;
    g1.castShadow = true;
    const g2 = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.09, 16, 64), mat(COL.gerrit));
    g2.rotation.x = Math.PI / 2;
    g2.position.y = 2.45;
    g2.castShadow = true;
    g.add(g1, g2);
    world.add(g);
    emitters.gerrit = new THREE.Vector3(SRC.gerrit.pos.x, 2.6, SRC.gerrit.pos.z);
    // Jira: a gem floating over a pedestal.
    const a = new THREE.Group();
    a.position.copy(SRC.jira.pos);
    const a1 = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 0.5, 40), mat(0xc2d4ff));
    a1.position.y = 0.25;
    a1.castShadow = true;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), new THREE.MeshStandardMaterial({ color: COL.jira, roughness: 0.25, flatShading: true }));
    gem.position.y = 1.55;
    gem.castShadow = true;
    a.add(a1, gem);
    world.add(a);
    emitters.jira = new THREE.Vector3(SRC.jira.pos.x, 1.9, SRC.jira.pos.z);
    world.userData.gem = gem;
    world.userData.ring = g2;
    world.userData.jenkinsTop = j2;
  }
  // Jenkins' top block lifts and settles, as the dashboard's Jenkins mark does; while the story's
  // build runs, it works with the mark's quick bounce. A phase that only ever advances keeps the
  // change of pace smooth.
  let jenkinsBusy = false, jenkinsPhase = 0;

  // ---- the moving parts: orbs, rings, ticks ---------------------------------------------------------
  const fx = [];
  const orbGeo = new THREE.SphereGeometry(0.17, 20, 14);

  function orb(color) {
    const m = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color }));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, opacity: 0.9 }));
    glow.scale.setScalar(1.4);
    m.add(glow);
    world.add(m);
    const trail = Array.from({ length: 14 }, (_, i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, opacity: 0.5 * (1 - i / 14) }));
      s.scale.setScalar(0.55 * (1 - i / 16));
      s.visible = false;
      world.add(s);
      return s;
    });
    return { m, trail, hist: [] };
  }

  function ring(at, color, { r0 = 0.6, r1 = 2.4, life = 1.4, y = 0.06 } = {}) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 72), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(at.x, y, at.z);
    world.add(mesh);
    fx.push({ t: 0, life, step(k) {
      const e = ease.out(k);
      mesh.scale.setScalar(r0 + (r1 - r0) * e);
      mesh.material.opacity = 0.75 * (1 - k);
    }, end() { world.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); } });
  }

  // A green tick that pops out of a finished job and floats away.
  function tickUp(p, size) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tickTex, transparent: true, depthWrite: false, opacity: 0, toneMapped: false }));
    const start = p.g.position.clone().add(new THREE.Vector3(0, CUBE_Y, 0));
    s.position.copy(start);
    world.add(s);
    fx.push({ t: 0, life: 1.4, step(k) {
      s.position.y = start.y + ease.out(k) * 1.0;
      s.scale.setScalar(size * (k < 0.22 ? ease.outBack(k / 0.22) : 1));
      s.material.opacity = k < 0.12 ? k / 0.12 : 1 - Math.max(0, (k - 0.55) / 0.45);
    }, end() { world.remove(s); s.material.dispose(); } });
  }

  // ---- time: the story's clock runs only while the farm is on screen -------------------------------
  let time = 0;
  const timers = [];
  const tweens = [];
  const wait = (s) => new Promise((r) => timers.push({ at: time + s, r }));
  const tween = (dur, fn, e = ease.inOut) => new Promise((r) => tweens.push({ t0: time, dur, fn, e, r }));

  /** An orb thrown along an arc: a new one, or `ball`, one already standing at `from`. */
  function fly(from, to, color, { dur = 1.5, lift = 3.2, ball = null } = {}) {
    const o = ball || orb(color);
    const mid = from.clone().lerp(to, 0.5);
    mid.y = Math.max(from.y, to.y) + lift;
    const curve = new THREE.QuadraticBezierCurve3(from.clone(), mid, to.clone());
    return tween(dur, (k) => {
      const p = curve.getPoint(k);
      o.m.position.copy(p);
      o.hist.unshift(p.clone());
      o.hist.length = Math.min(o.hist.length, o.trail.length * 2);
      o.trail.forEach((s, i) => {
        const h = o.hist[i * 2];
        s.visible = Boolean(h);
        if (h) s.position.copy(h);
      });
    }).then(() => {
      world.remove(o.m);
      o.trail.forEach((s) => world.remove(s));
    });
  }

  // ---- jobs ----------------------------------------------------------------------------------------------
  /** Gives an agent a job that takes `dur` seconds; resolves when it is done. */
  function startJob(p, color, dur, k = 0) {
    let resolve;
    const promise = new Promise((r) => { resolve = r; });
    p.coreMat.color.setHex(color);
    p.coreMat.emissive.setHex(color);
    p.job = { k, dur, age: 0, doneAt: -1, resolve, promise };
    return promise;
  }
  function finishJob(p) {
    const j = p.job;
    j.k = 1;
    j.doneAt = time;
    tickUp(p, p.story ? 0.95 : 0.6);
    j.resolve();
  }
  /** Lets the job in hand finish within `s` seconds. */
  function hurry(p, s) {
    const j = p.job;
    j.dur = s / Math.max(0.05, 1 - j.k);
    return j.promise;
  }

  // ---- words on the scene: small labels that follow their objects --------------------------------
  const tags = [];
  function tag(text, anchor, { kind = "", life = 0, sub = "" } = {}) {
    const el = document.createElement("div");
    el.className = `tag ${kind}`;
    const b = document.createElement("b");
    b.textContent = text;
    el.append(b);
    if (sub) { const s = document.createElement("span"); s.textContent = sub; el.append(s); }
    overlay.append(el);
    requestAnimationFrame(() => el.classList.add("on"));
    // ax, ay: where on the label its anchor sits, from the left (Ushko's label hangs off to the
    // right) and from the top (the bottom edge; an ask packed into a ball sits on its centre).
    const t = { el, anchor, dead: false, ax: kind === "ushko" ? 0.28 : 0.5, ay: 1 };
    tags.push(t);
    const remove = () => {
      if (t.dead) return;
      t.dead = true;
      el.classList.remove("on");
      setTimeout(() => { el.remove(); tags.splice(tags.indexOf(t), 1); }, 400);
    };
    if (life) wait(life).then(remove);
    t.remove = remove;
    t.set = (text2, sub2) => {
      b.textContent = text2;
      if (sub2 !== undefined) { let s = el.querySelector("span"); if (!s) { s = document.createElement("span"); el.append(s); } s.textContent = sub2; }
      el.classList.remove("bump");
      void el.offsetWidth;
      el.classList.add("bump");
    };
    return t;
  }

  /** How many pixels one world unit spans on screen at `at`. */
  const unitPx = (at) => {
    const a = at.clone().add(world.position).project(camera);
    const b = at.clone().add(world.position).add(new THREE.Vector3(0, 1, 0)).project(camera);
    return (Math.abs(b.y - a.y) / 2) * H;
  };

  /** An ask turns into the ball it hands over, in three beats you can follow: it fills with its
   *  source's colour from the bottom up, as a job's cube fills over an agent; it rounds into a
   *  glossy ball the size of the orb, onto the spot the orb is thrown from; and it crouches for
   *  the throw. Resolves with the orb standing where the ball is, which takes over in the same
   *  frame, so the ball is what flies. */
  async function pack(t, at, source) {
    const el = t.el;
    const w0 = el.offsetWidth, h0 = el.offsetHeight;
    const d = Math.max(18, Math.round(unitPx(at) * 0.5));
    el.classList.add("thrown", `src-${source}`);
    el.style.width = `${w0}px`;
    el.style.height = `${h0}px`;
    await tween(0.42, (k) => {
      el.style.setProperty("--fill", `${(k * 100).toFixed(1)}%`);
      el.style.setProperty("--text", String(Math.max(0, 1 - k / 0.55)));
    }, ease.inOut);
    el.style.padding = "0";
    await tween(0.4, (k) => {
      const r = 16 + (d / 2 - 16) * k;
      el.style.width = `${w0 + (d - w0) * k}px`;
      el.style.height = `${h0 + (d - h0) * k}px`;
      el.style.borderRadius = `${r}px ${r}px ${r}px ${4 + (r - 4) * k}px`;
      el.style.setProperty("--round", String(k));
      t.ay = 1 - 0.5 * k;
    }, ease.inOut);
    await tween(0.16, (k) => { el.style.scale = `${1 + 0.2 * k} ${1 - 0.2 * k}`; }, ease.out);
    const o = orb(SRC[source].color);
    o.m.position.copy(at);
    t.remove();
    return o;
  }

  for (const [id, s] of Object.entries(SRC)) tag(s.name, emitters[id].clone().add(new THREE.Vector3(0, 0.9, 0)), { kind: `src src-${id}`, sub: s.what });
  // Ushko's own label says what it is doing: listening, watching something, counting what it hears.
  const ear = tag("Ushko", new THREE.Vector3(DISH_POS.x, 4.6, DISH_POS.z), { kind: "ushko", sub: "listening" });
  const hear = (what) => { ear.set("Ushko", what); ear.el.classList.toggle("busy", what !== "listening"); };

  // ---- the story ---------------------------------------------------------------------------------------
  let focus = HOME.clone(), focusTarget = focus.clone();
  const turnTo = (v) => { dishYawTarget = Math.atan2(v.x - DISH_POS.x, v.z - DISH_POS.z); };

  const ROUNDS = [
    { agent: "Implementer", source: "gerrit", asks: "Watch review 91703 for me", cmd: "$ gr watch 91703", watching: "watching review 91703",
      jobs: [["OSW-1488", COL.jira], ["OSW-1491", COL.jenkins]], quiet: 0,
      signals: ["New review comment", "Code-Review −1", "2 inline comments"], bundle: "3 comments → 1 message",
      back: "Back on review 91703", backSub: "3 review comments to answer" },
    { agent: "Reviewer", source: "jenkins", asks: "Tell me when build #212 ends", cmd: "$ jk build OSWIN", watching: "watching build #212",
      jobs: [["OSW-1494", COL.gerrit], ["OSW-1497", COL.plum]], quiet: 2.6,
      signals: ["Build #212 failed"], bundle: "passing it on",
      back: "Back on build #212", backSub: "It failed in Test" },
    { agent: "Architect", source: "jira", asks: "Tell me when the PM answers", cmd: "asked on OSW-1502", watching: "watching OSW-1502",
      jobs: [["OSW-1503", COL.jenkins], ["OSW-1506", COL.gerrit]], quiet: 2.6,
      signals: ["The PM replied"], bundle: "passing it on",
      back: "Back on OSW-1502", backSub: "The PM answered" },
  ];

  async function round(R) {
    const p = pod(R.agent);
    const src = SRC[R.source];
    const over = p.g.position.clone().add(new THREE.Vector3(0, 2.45, 0));
    // 1 · The agent hands the wait to Ushko.
    onStep(0);
    p.story = true;
    halo.position.x = p.g.position.x;
    halo.position.z = p.g.position.z;
    haloTarget = 1;
    focusTarget = p.g.position.clone().lerp(HOME, 0.72);
    if (p.job && p.job.doneAt < 0) await hurry(p, 0.9);
    await wait(0.6);
    turnTo(p.g.position);
    const ask = tag(R.asks, over, { kind: "say", sub: R.cmd });
    await wait(2.2);
    // The ask becomes the ball it hands over (pack), and the ball is thrown to Ushko, as the
    // news is thrown back; a ripple of its colour at the agent's feet as it goes.
    const ball = await pack(ask, over, R.source);
    ring(p.g.position, src.color, { r0: 0.4, r1: 1.7, life: 0.8, y: 0.2 });
    await fly(over, tipWorld(), src.color, { dur: 1.2, lift: 2.2, ball });
    dishKick = 1;
    ring(DISH_POS, src.color, { r0: 0.8, r1: 2.4, life: 1.1 });
    hear(R.watching);
    if (R.source === "jenkins") jenkinsBusy = true; // the build it asked for is running
    await wait(0.4);

    // 2 · It gets on with its next job while Ushko listens.
    onStep(1);
    focusTarget = p.g.position.clone().lerp(DISH_POS, 0.5).lerp(HOME, 0.45);
    const work = (async () => {
      const wt = tag(`Next job: ${R.jobs[0][0]}`, over, { kind: "work", sub: "while Ushko listens" });
      for (let i = 0; i < R.jobs.length; i++) {
        if (i) wt.set(`Next job: ${R.jobs[i][0]}`, `${i} done while Ushko listens`);
        await startJob(p, R.jobs[i][1], 2.7);
        await wait(0.5);
      }
      wt.set(`${R.jobs.length} jobs done`, "while it would have waited");
      return wt;
    })();
    const listen = (async () => {
      turnTo(src.pos);
      await wait(0.9 + R.quiet);
      let heard = 0;
      for (const s of R.signals) {
        if (R.source === "jenkins") jenkinsBusy = false; // the build has ended: this is its news
        const said = tag(s, emitters[R.source].clone().add(new THREE.Vector3(0, 1.6, 0)), { kind: `event src-${R.source}`, life: 1.9 });
        await fly(emitters[R.source], tipWorld(), src.color, { dur: 1.35 });
        heard++;
        dishKick = 1;
        ring(DISH_POS, src.color, { r0: 0.8, r1: 2.6, life: 1.2 });
        hear(R.signals.length > 1 ? (heard < R.signals.length ? `${heard} heard · waiting for quiet…` : `${heard} heard · quiet now`) : "heard it");
        said.remove();
        await wait(R.signals.length > 1 ? 0.35 : 0.2);
      }
      await wait(0.5);
      hear(R.bundle);
    })();
    const [done] = await Promise.all([work, listen]);
    await wait(1.0);

    // 3 · The news comes back, to the same agent.
    onStep(2);
    turnTo(p.g.position);
    await wait(0.7);
    hear("listening");
    done.remove();
    focusTarget = p.g.position.clone().lerp(HOME, 0.7);
    await fly(tipWorld(), p.g.position.clone().add(new THREE.Vector3(0, 1.4, 0)), COL.coral, { dur: 1.2, lift: 2.6 });
    dishKick = 0.6;
    p.target = 1;
    p.jump = 0;
    ring(p.g.position, COL.podBack, { r0: 0.5, r1: 2.2, life: 1.3, y: 0.2 });
    const back = tag(R.back, over, { kind: "woke", sub: R.backSub });
    await startJob(p, COL.coral, 3.4);
    back.remove();
    p.target = 0;
    haloTarget = 0;
    await wait(0.6);
    p.story = false;
    p.nextJob = 1 + Math.random() * 2;
  }

  async function story() {
    await wait(0.8);
    for (let i = 0; ; i = (i + 1) % ROUNDS.length) await round(ROUNDS[i]);
  }

  // ---- the frame ----------------------------------------------------------------------------------------
  let W = 1, H = 1, dist = 34;
  let mx = 0, my = 0, px = 0, py = 0;
  const v = new THREE.Vector3();

  function resize() {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    // The island is about 16 units wide; frame it with a little air whatever the shape.
    // Narrow screens step back so the whole island stays in view.
    const narrow = W < 640;
    overlay.classList.toggle("narrow", narrow);
    const fitW = (narrow ? 19 : 23) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    const fitH = 12.5 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    dist = Math.max(fitW, fitH);
    camera.updateProjectionMatrix();
  }

  function frame(dt) {
    time += dt;
    for (let i = timers.length - 1; i >= 0; i--) if (timers[i].at <= time) { timers[i].r(); timers.splice(i, 1); }
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      const k = Math.min(1, (time - tw.t0) / tw.dur);
      tw.fn(tw.e(k));
      if (k >= 1) { tweens.splice(i, 1); tw.r(); }
    }
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      f.t += dt;
      const k = Math.min(1, f.t / f.life);
      f.step(k);
      if (k >= 1) { f.end(); fx.splice(i, 1); }
    }

    // The agents: busy with a job, nodding along; a hop and a warm glow when news comes back.
    for (const p of pods) {
      const j = p.job;
      let s = 0, drop = 0;
      if (j) {
        j.age += dt;
        if (j.doneAt < 0) {
          j.k = Math.min(1, j.k + dt / j.dur);
          if (j.k >= 1) finishJob(p);
        }
        const app = Math.min(1, j.age / 0.5);
        s = ease.outBack(app);
        drop = (1 - ease.out(app)) * 0.9;
        if (j.doneAt >= 0) {
          const l = (time - j.doneAt) / 0.45;
          if (l >= 1) { p.job = null; s = 0; if (!p.story) p.nextJob = 0.4 + Math.random() * 1.6; }
          else s = l < 0.3 ? 1 + l * 0.8 : 1.24 * (1 - ease.inOut((l - 0.3) / 0.7));
        }
      } else if (!p.story && !reduced) {
        p.nextJob -= dt;
        if (p.nextJob < 0) startJob(p, JOB_COLORS[Math.floor(Math.random() * JOB_COLORS.length)], 5 + Math.random() * 8);
      }
      const busy = p.job && p.job.doneAt < 0 ? 1 : 0;
      p.cube.scale.setScalar(Math.max(0.0001, s));
      p.core.scale.y = Math.max(0.03, p.job ? p.job.k : 0);
      p.cube.rotation.y += dt * 0.55;
      p.cube.position.y = CUBE_Y + drop + Math.sin(time * 1.7 + p.phase) * 0.05;

      p.a += (p.target - p.a) * Math.min(1, dt * 3.2);
      p.mat.color.copy(podColor).lerp(backColor, p.a);
      p.mat.emissive.copy(glowColor).multiplyScalar(p.a * 0.28);
      let y = 0, sy = 1;
      if (p.jump >= 0) {
        p.jump += dt / 0.75;
        const k = Math.min(1, p.jump);
        y = Math.sin(Math.PI * k) * 0.95;
        sy = k < 0.12 ? 1 - k * 1.2 : k > 0.88 ? 1 - (1 - k) * 1.2 : 1 + Math.sin(Math.PI * k) * 0.08;
        if (k >= 1) p.jump = -1;
      }
      // Working is a quick, happy nod; the eyes look up at the job.
      const nod = busy && p.jump < 0 ? Math.abs(Math.sin(time * 6 + p.phase)) : 0;
      p.inner.position.y = y + nod * 0.04;
      p.inner.rotation.x = nod * 0.05;
      p.inner.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
      p.look += (busy - p.look) * Math.min(1, dt * 4);
      p.blink -= dt;
      let open = 1;
      if (p.blink < 0.12) open = 0.15;
      if (p.blink < 0) p.blink = 2 + Math.random() * 3;
      for (const e of p.eyes) { e.scale.set(1, open, 0.5); e.position.y = 0.56 + p.look * 0.07; }
    }

    haloOn += (haloTarget - haloOn) * Math.min(1, dt * 3);
    halo.material.opacity = haloOn * (0.7 + Math.sin(time * 3) * 0.15);
    halo.scale.setScalar(0.9 + haloOn * 0.1 + Math.sin(time * 3) * 0.03);

    // Ushko's dish turns to whatever it is listening to.
    let d = dishYawTarget - dishYaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    dishYaw += d * Math.min(1, dt * 2.6);
    head.rotation.y = dishYaw;
    dishKick = Math.max(0, dishKick - dt * 1.6);
    tip.scale.setScalar(1 + dishKick * 0.6);
    tipMat.emissiveIntensity = 0.6 + dishKick * 1.6 + Math.sin(time * 2.2) * 0.15;
    tipGlow.material.opacity = 0.45 + dishKick * 0.5;
    world.userData.gem.rotation.y += dt * 0.7;
    // The sources move as their marks do in the dashboard, at the model's size: the Jira gem
    // floats about 6% of its height every 2.4 s while it turns a quarter turn in 2.24 s; the
    // Gerrit ring bobs as much every 2.8 s; the Jenkins top block lifts as much and settles
    // every 2.6 s, or every 0.6 s while a build runs.
    world.userData.gem.position.y = 1.55 + Math.sin(time * (2 * Math.PI / 2.4)) * 0.14;
    world.userData.ring.position.y = 2.45 + Math.sin(time * (2 * Math.PI / 2.8) + 1) * 0.16;
    jenkinsPhase += dt * (2 * Math.PI) / (jenkinsBusy ? 0.6 : 2.6);
    world.userData.jenkinsTop.position.y = 1.55 + ((1 - Math.cos(jenkinsPhase)) / 2) * 0.14;

    // The camera drifts, leans towards what matters, and follows the pointer a little.
    px += (mx - px) * Math.min(1, dt * 2);
    py += (my - py) * Math.min(1, dt * 2);
    focus.lerp(focusTarget, Math.min(1, dt * 0.9));
    const yaw = 0.42 + Math.sin(time * 0.06) * 0.1 + px * 0.12;
    const pitch = 0.56 - py * 0.05;
    camera.position.set(
      focus.x + Math.sin(yaw) * Math.cos(pitch) * dist,
      focus.y + Math.sin(pitch) * dist,
      focus.z + Math.cos(yaw) * Math.cos(pitch) * dist,
    );
    camera.lookAt(focus);
    world.position.y = Math.sin(time * 0.5) * 0.08;
    renderer.render(scene, camera);

    // Labels follow their objects. Where a label sits goes in `translate`, which CSS applies
    // before `scale`: in `transform` the pop-in's scale (.7 → 1) would scale the position too,
    // and every label would fly in diagonally from the frame's top-left corner.
    for (const t of tags) {
      v.copy(t.anchor).add(world.position).project(camera);
      // Kept inside the frame, so a word near the edge is never cut off.
      const w = t.el.offsetWidth;
      const x = Math.min(W - (1 - t.ax) * w - 6, Math.max(t.ax * w + 6, ((v.x + 1) / 2) * W));
      t.el.style.translate = `calc(${x}px - ${t.ax * 100}%) calc(${((1 - v.y) / 2) * H}px - ${t.ay * 100}%)`;
    }
  }

  // ---- running only when seen ---------------------------------------------------------------------------
  let visible = true, looping = false, last = 0;
  const running = () => visible && !document.hidden;
  const loop = (now) => {
    if (!running()) { looping = false; return; }
    frame(Math.min(0.05, (now - last) / 1000));
    last = now;
    requestAnimationFrame(loop);
  };
  const go = () => {
    if (reduced || looping || !running()) return;
    looping = true;
    last = performance.now();
    requestAnimationFrame(loop);
  };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; go(); }).observe(canvas);
  document.addEventListener("visibilitychange", go);
  // Resizing the canvas clears it; drawing again before the browser paints keeps it from flashing
  // blank between frames while a window is dragged wider or narrower.
  new ResizeObserver(() => { resize(); frame(0); }).observe(canvas);
  addEventListener("pointermove", (e) => { mx = (e.clientX / innerWidth - 0.5) * 2; my = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });

  // The farm opens busy: every agent already part-way through a job.
  for (const p of pods) {
    startJob(p, JOB_COLORS[Math.floor(Math.random() * JOB_COLORS.length)], 5 + Math.random() * 8, Math.random() * 0.85);
    p.job.age = 1;
  }
  resize();
  if (reduced) {
    // One still: the Implementer, back on its review after two other jobs.
    const p = pod("Implementer");
    p.a = p.target = 1;
    halo.position.set(p.g.position.x, 0.13, p.g.position.z);
    haloOn = haloTarget = 1;
    startJob(p, COL.coral, 1, 0.45);
    p.job.age = 1;
    tag("Back on review 91703", p.g.position.clone().add(new THREE.Vector3(0, 2.45, 0)), { kind: "woke", sub: "after 2 other jobs" });
    onStep(2);
    frame(0);
  } else {
    story();
    go();
  }
  /** Runs the clock forward without waiting for frames: for checking the story beat by beat. */
  const advance = async (seconds) => {
    for (let i = 0; i < seconds * 30; i++) { frame(1 / 30); if (i % 15 === 0) await Promise.resolve(); }
  };
  return { resize, advance };
}
