// The public landing page, as a static site: no server behind it, so it asks nothing of one.
// The hero is farm.js: a small 3D agent farm that shows what Ushko does without a word. Below it,
// one agent's hour with and without Ushko makes the point in numbers: four jobs instead of one.

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- the farm, and the legend that follows it -----------------------------------------------------

async function farm() {
  const hero = document.getElementById("hero");
  const steps = [...document.querySelectorAll("#legend li")];
  const onStep = (i) => steps.forEach((li, n) => li.classList.toggle("on", n === i));
  try {
    const { createFarm } = await import("./farm.js");
    const f = createFarm(document.getElementById("farm"), document.getElementById("tags"), { onStep, reduced });
    if (new URLSearchParams(location.search).has("debug")) window.ushkoFarm = f;
  } catch (e) {
    // No WebGL, or the 3D library could not load: a still drawing of the farm instead.
    console.warn("Ushko: the 3D farm is unavailable", e);
    hero.classList.add("no-3d");
  }
}

// ---- one agent's hour, with and without Ushko --------------------------------------------------------
// A playhead sweeps an hour in a few seconds; each job ticks off as it passes and the counts climb.
// It holds on the result, rewinds, and plays again, only while it is on screen.

function hour() {
  const el = document.getElementById("hour");
  if (!el) return;
  const num = (node, name) => parseFloat(node.style.getPropertyValue(name));
  const jobs = [...el.querySelectorAll("[data-done]")].map((b) => ({ b, at: num(b, "--e") }));
  const pings = [...el.querySelectorAll(".ping")].map((b) => ({ b, at: num(b, "--s") }));
  const lanes = [...el.querySelectorAll(".lane")].map((lane) => ({
    lane, count: lane.querySelector("[data-count]"), unit: lane.querySelector("[data-unit]"), n: -1,
  }));
  const clock = el.querySelector("[data-clock]");
  const show = (min) => {
    el.style.setProperty("--p", (min / 60).toFixed(4));
    clock.textContent = `${Math.round(min)} min`;
    for (const j of jobs) j.b.classList.toggle("done", min >= j.at);
    for (const p of pings) p.b.classList.toggle("on", min >= p.at);
    for (const l of lanes) {
      const n = l.lane.querySelectorAll("[data-done].done").length;
      if (n === l.n) continue;
      if (n > l.n && l.n >= 0) { l.count.parentElement.classList.remove("tick"); void l.count.offsetWidth; l.count.parentElement.classList.add("tick"); }
      l.n = n;
      l.count.textContent = String(n);
      l.unit.textContent = n === 1 ? "job done" : "jobs done";
    }
  };
  if (reduced) { show(60); return; }
  const SWEEP = 10, HOLD = 3.4, REWIND = 0.7;
  const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let t = 0, last = 0, on = false;
  const step = (now) => {
    if (!on) return;
    t += Math.min(0.05, (now - last) / 1000);
    last = now;
    if (t > SWEEP + HOLD + REWIND) t = 0;
    const min = t <= SWEEP ? (t / SWEEP) * 60 : t <= SWEEP + HOLD ? 60 : 60 * (1 - ease((t - SWEEP - HOLD) / REWIND));
    show(min);
    requestAnimationFrame(step);
  };
  new IntersectionObserver(([e]) => {
    const was = on;
    on = e.isIntersecting;
    if (on && !was) { last = performance.now(); requestAnimationFrame(step); }
  }, { threshold: 0.25 }).observe(el);
  show(0);
  if (new URLSearchParams(location.search).has("debug")) window.ushkoHour = show;
}

// ---- the page around it --------------------------------------------------------------------------

function reveal() {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
}

function header() {
  const top = document.getElementById("top");
  const hero = document.getElementById("hero");
  const on = () => {
    const past = hero.getBoundingClientRect().bottom < 72;
    top.classList.toggle("is-scrolled", scrollY > 8 && !past);
    top.classList.toggle("is-light", past);
  };
  addEventListener("scroll", on, { passive: true });
  on();
}

farm();
hour();
reveal();
header();
