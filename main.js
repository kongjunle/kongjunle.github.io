import { renderContent, setActiveNav, observeReveal } from "./ui.js";
import { createScene } from "./scene.js";
import { Sound } from "./audio.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const clamp01 = (x) => Math.min(1, Math.max(0, x));

renderContent();
observeReveal();

const sound = new Sound();
const loaderBar = $(".loader-bar span");
loaderBar.style.width = "30%";

// ───────── 3D ─────────
let world = null;
try {
  world = createScene($("#scene"));
} catch (e) {
  console.error("3D scene failed — showing page without it.", e);
  $("#scene").style.display = "none";
}
loaderBar.style.width = "70%";

// Use a real 3D avatar if one exists at assets/avatar.glb (or ?avatar=URL for testing);
// otherwise the built-in placeholder stays.
if (world) {
  const url = new URLSearchParams(location.search).get("avatar") || "assets/avatar.glb";
  fetch(url, { method: "HEAD" })
    .then((r) => (r.ok ? world.loadAvatar(url) : null))
    .then((rep) => rep && console.info("[avatar] loaded", rep))
    .catch((e) => console.warn("[avatar] could not load model, keeping placeholder:", e));
}

// ───────── smooth scroll ─────────
let lenis = null;
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  try {
    const { default: Lenis } = await import("lenis");
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
  } catch (e) {
    console.warn("Lenis unavailable, using native scroll", e);
  }
}

// ───────── layout anchors ─────────
const S = {
  hero: $("#hero"), about: $("#about"), interests: $("#interests"),
  journey: $("#journey"), projects: $("#projects"), contact: $("#contact"),
};
const A = {};
function measure() {
  const vh = window.innerHeight;
  const top = (el) => el.getBoundingClientRect().top + window.scrollY;
  A.vh = vh;
  A.scan = top(S.about);
  A.scanEnd = A.scan + S.about.offsetHeight - vh;
  A.int = top(S.interests);
  A.intEnd = A.int + S.interests.offsetHeight - vh;
  A.journey = top(S.journey);
  A.projects = top(S.projects);
  A.contact = top(S.contact);
}
measure();
window.addEventListener("resize", () => { measure(); world?.resize(); });
window.addEventListener("load", measure);

// ───────── navigation ─────────
function targetFor(id) {
  return { hero: 0, about: A.scanEnd, interests: A.int + 2, journey: A.journey, projects: A.projects, contact: A.contact }[id] ?? 0;
}
$$("[data-nav], [data-to-top]").forEach((a) =>
  a.addEventListener("click", (e) => {
    e.preventDefault();
    const y = a.hasAttribute("data-to-top") ? 0 : targetFor(a.dataset.nav);
    if (lenis) lenis.scrollTo(y, { duration: 1.8 });
    else window.scrollTo({ top: y, behavior: "smooth" });
  })
);

// ───────── sound UI ─────────
const soundBtn = $("#soundBtn");
const hint = $("#soundHint");
const hideHint = () => hint.classList.add("hide");
setTimeout(hideHint, 9000);
soundBtn.addEventListener("click", () => {
  const on = sound.toggle();
  soundBtn.setAttribute("aria-pressed", on);
  soundBtn.setAttribute("aria-label", on ? "Turn sound off" : "Turn sound on");
  hideHint();
  sound.click();
});
document.addEventListener("pointerover", (e) => {
  const el = e.target.closest("a, button");
  if (el && !el.contains(e.relatedTarget)) sound.hover();
});
document.addEventListener("click", (e) => { if (e.target.closest("a, button.card, .modal-close")) sound.click(); });

// ───────── overlays ─────────
const heroCopy = $(".hero-copy");
const scrollCue = $(".scroll-cue");
const scanSticky = $("#about .sticky");
const scanNum = $("#scanNum");
const scanCards = $$(".scan-card");
const intCards = $$(".int-card");
const intDots = $$("[data-int-dots] i");
let lastNav = "", lastChapter = -1, lastT1 = 0;

function sectionAt(y) {
  const p = y + A.vh * 0.45;
  if (p < A.scan) return "hero";
  if (p < A.int) return "about";
  if (p < A.journey) return "interests";
  if (p < A.projects) return "journey";
  if (p < A.contact) return "projects";
  return "contact";
}

// ───────── loop ─────────
const clock = { start: performance.now(), last: performance.now() };
let ready = false;

function frame(now) {
  lenis?.raf(now);
  const t = (now - clock.start) / 1000;
  const dt = Math.min(0.05, (now - clock.last) / 1000);
  clock.last = now;

  const y = window.scrollY;
  const vh = A.vh;
  const st = {
    t1: clamp01(y / A.scan),
    t2: clamp01((y - A.scan) / (A.scanEnd - A.scan)),
    t3: clamp01((y - A.scanEnd) / (A.int - A.scanEnd)),
    t4: clamp01((y - A.int) / (A.intEnd - A.int)),
    t5: clamp01((y - (A.contact - vh)) / (vh * 0.8)),
  };
  st.phase = y > A.contact - vh ? "contact" : "main";

  const info = world ? world.update(st, t, dt) : { night: 0 };

  // hero
  heroCopy.style.opacity = 1 - clamp01(st.t1 * 2.2);
  heroCopy.style.transform = `translateY(${-st.t1 * 120}px)`;
  scrollCue.style.opacity = 1 - clamp01(st.t1 * 6);
  if (lastT1 > 0.3 && st.t1 === 0) world?.greet(t + 0.3);
  lastT1 = st.t1;

  // scan
  const scanUI = clamp01(st.t2 * 10) * (1 - clamp01(st.t3 * 3));
  scanSticky.style.setProperty("--scan-ui", scanUI);
  scanNum.textContent = String(Math.round(st.t2 * 100)).padStart(3, "0");
  let latest = null;
  scanCards.forEach((c) => {
    const on = st.t2 >= +c.dataset.at && st.t3 < 0.35;
    if (on && !c.classList.contains("on")) sound.reveal();
    c.classList.toggle("on", on);
    if (on && (!latest || +c.dataset.at > +latest.dataset.at)) latest = c;
  });
  scanCards.forEach((c) => c.classList.toggle("latest", c === latest));
  sound.setScan(!!info.scanning && st.t2 < 1, st.t2);
  sound.typing(!!info.typing);

  // interests
  const showInt = st.phase === "main" && st.t3 > 0.85 && y < A.journey - vh * 0.3;
  const chapter = showInt ? Math.min(2, Math.floor(st.t4 * 3)) : -1;
  if (chapter !== lastChapter && chapter >= 0) sound.chapter();
  lastChapter = chapter;
  intCards.forEach((c, i) => {
    c.classList.toggle("on", i === chapter);
    c.classList.toggle("past", chapter > i);
  });
  intDots.forEach((d, i) => d.classList.toggle("on", i === chapter));

  // nav + theme
  const sec = sectionAt(y);
  if (sec !== lastNav) {
    setActiveNav(sec);
    if (lastNav) sound.whoosh();
    lastNav = sec;
  }
  document.body.classList.toggle("dark", info.night > 0.5 && sec === "about");

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ───────── loader ─────────
await document.fonts.ready.catch(() => {});
loaderBar.style.width = "100%";
measure();
setTimeout(() => {
  $("#loader").classList.add("done");
  ready = true;
  world?.greet((performance.now() - clock.start) / 1000 + 0.5);
}, 500);
