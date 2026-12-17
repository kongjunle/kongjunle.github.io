// Fills the page with text from content.js and wires up the HTML UI.
import { content as C } from "./content.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const ICONS = {
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.5h4v11H3zM9.5 9.5h3.8v1.6h.1c.5-1 1.8-1.9 3.7-1.9 4 0 4.7 2.6 4.7 6v5.3h-4v-4.7c0-1.1 0-2.6-1.6-2.6s-1.8 1.2-1.8 2.5v4.8h-4z"/></svg>',
  github: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.4-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.6 2.4 1.1 3 .9.1-.7.4-1.1.6-1.4-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.6 9.6 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2z"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L2 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.4 4.7H5.6z"/></svg>',
};

const THUMBS = {
  teal: '<svg viewBox="0 0 100 70"><g fill="#fbf5ec"><rect x="4" y="10" width="26" height="18" rx="4"/><rect x="38" y="26" width="26" height="18" rx="4"/><rect x="70" y="42" width="26" height="18" rx="4"/></g><path d="M30 19h4a4 4 0 0 1 4 4v12M64 35h2a4 4 0 0 1 4 4v12" stroke="#ffb547" stroke-width="3" fill="none"/><circle cx="83" cy="51" r="4" fill="#e8743b"/></svg>',
  green: '<svg viewBox="0 0 100 70"><g stroke="#fbf5ec" stroke-width="2"><path d="M14 18v40M32 12v40M50 22v34M68 8v36M86 4v30"/></g><g><rect x="9" y="28" width="10" height="20" rx="2" fill="#f28b82"/><rect x="27" y="20" width="10" height="22" rx="2" fill="#fbf5ec"/><rect x="45" y="30" width="10" height="16" rx="2" fill="#f28b82"/><rect x="63" y="14" width="10" height="22" rx="2" fill="#fbf5ec"/><rect x="81" y="8" width="10" height="18" rx="2" fill="#fbf5ec"/></g></svg>',
  orange: '<svg viewBox="0 0 100 70"><rect x="14" y="8" width="72" height="54" rx="8" fill="#fbf5ec"/><g fill="#e8743b"><rect x="24" y="20" width="40" height="5" rx="2.5"/><rect x="24" y="31" width="52" height="5" rx="2.5" opacity=".5"/><rect x="24" y="42" width="30" height="5" rx="2.5" opacity=".5"/></g><circle cx="76" cy="22" r="5" fill="#2f5d62"/></svg>',
  plum: '<svg viewBox="0 0 100 70"><rect x="6" y="6" width="88" height="58" rx="8" fill="#fbf5ec"/><path d="M14 50 30 38l14 6 16-18 14 8 14-14" stroke="#8a5f8f" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><g fill="#ffb547"><circle cx="30" cy="38" r="3.5"/><circle cx="60" cy="26" r="3.5"/><circle cx="88" cy="20" r="3.5"/></g></svg>',
};

export function renderContent() {
  const full = `${C.name.first} ${C.name.last}`;
  document.title = `${full} · ${C.role}`;
  $$("[data-initials]").forEach((e) => (e.textContent = C.initials));
  $$("[data-first]").forEach((e) => (e.textContent = C.name.first));
  $$("[data-last]").forEach((e) => (e.textContent = C.name.last));
  $$("[data-fullname]").forEach((e) => (e.textContent = full));
  $$("[data-greeting]").forEach((e) => (e.textContent = C.greeting));
  $$("[data-role]").forEach((e) => (e.textContent = C.role));
  $$("[data-tagline]").forEach((e) => (e.textContent = C.tagline));
  $$("[data-location]").forEach((e) => (e.textContent = C.location));
  $$("[data-status]").forEach((e) => (e.textContent = C.status));
  $$("[data-bio]").forEach((e) => (e.textContent = C.scan.bio));
  $$("[data-year]").forEach((e) => (e.textContent = new Date().getFullYear()));
  $$("[data-email-link]").forEach((e) => (e.href = `mailto:${C.email}`));
  $("[data-skills]").innerHTML = C.scan.skills.map((s) => `<li>${esc(s)}</li>`).join("");

  $("[data-int-cards]").innerHTML = C.interests
    .map(
      (it, i) => `
    <article class="int-card" data-chapter="${i}">
      <p class="kicker">${esc(it.kicker)}</p>
      <h3>${esc(it.title)}</h3>
      <p>${esc(it.body)}</p>
      <ul>${it.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
      <div class="stat"><b>${esc(it.stat.value)}</b><span>${esc(it.stat.label)}</span></div>
    </article>`
    )
    .join("");
  $("[data-int-dots]").innerHTML = C.interests.map(() => "<i></i>").join("");

  for (const key of ["experience", "education"]) {
    $(`[data-${key}]`).innerHTML = C[key]
      .map(
        (j) => `<li><span class="when">${esc(j.when)}</span><h4>${esc(j.title)}</h4>
        <p class="place">${esc(j.place)}</p>${j.grade ? `<p class="grade">${esc(j.grade)}</p>` : ""}<p>${esc(j.body)}</p></li>`
      )
      .join("");
  }

  $("[data-projects]").innerHTML =
    C.projects
      .map(
        (p, i) => `
    <button type="button" class="card" data-project="${i}" aria-haspopup="dialog">
      <div class="thumb t-${p.theme}"><span class="tag">${esc(p.tag)}</span>${THUMBS[p.theme] || ""}</div>
      <h3>${esc(p.title)}</h3><p>${esc(p.desc)}</p>
      <span class="more">View details →</span>
    </button>`
      )
      .join("") +
    `<a class="card new" href="#contact" data-nav="contact"><div class="thumb"><span>+</span></div><h3>Your project here?</h3><p>Let's build something together</p></a>`;

  setupModal();

  $("[data-socials]").innerHTML = C.socials
    .map((s) => `<a href="${esc(s.href)}" aria-label="${esc(s.label)}" target="_blank" rel="noopener">${ICONS[s.icon] || ""}</a>`)
    .join("");
}

// Project popup (native <dialog>: Esc closes it and focus returns to the card)
function setupModal() {
  const modal = $("[data-modal]");
  const body = $("[data-modal-body]");
  $("[data-projects]").addEventListener("click", (e) => {
    const card = e.target.closest("[data-project]");
    if (!card) return;
    const p = C.projects[card.dataset.project];
    const d = p.details;
    body.innerHTML = `
      <p class="kicker">${esc(d.context)}</p>
      <h3 id="modalTitle">${esc(p.title)}</h3>
      <h4>The challenge</h4><p>${esc(d.challenge)}</p>
      <h4>My part</h4><ul>${d.role.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
      ${d.approach ? `<h4>Our approach</h4><ul>${d.approach.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}
      <h4>The result</h4><p>${esc(d.result)}</p>
      ${(d.images || []).map((m) => `<figure><img src="${esc(m.src)}" alt="${esc(m.caption)}" /><figcaption>${esc(m.caption)}</figcaption></figure>`).join("")}`;
    modal.showModal();
    modal.scrollTop = 0;
  });
  // close button, or a click on the dimmed backdrop
  modal.addEventListener("click", (e) => {
    if (e.target === modal || e.target.closest("[data-modal-close]")) modal.close();
  });
}

// Nav pill highlight
export function setActiveNav(id) {
  const pill = $(".nav-pill");
  const ind = $(".nav-indicator");
  let found = null;
  $$(".nav-pill a").forEach((a) => {
    const on = a.dataset.nav === id;
    a.classList.toggle("active", on);
    if (on) found = a;
  });
  if (found) {
    const pr = pill.getBoundingClientRect(), r = found.getBoundingClientRect();
    ind.style.left = r.left - pr.left + "px";
    ind.style.width = r.width + "px";
    ind.style.opacity = 1;
  } else ind.style.opacity = 0;
}

// Fade-in for timeline items
export function observeReveal() {
  const io = new IntersectionObserver(
    (es) => es.forEach((e) => e.isIntersecting && (e.target.classList.add("in"), io.unobserve(e.target))),
    { threshold: 0.3 }
  );
  $$(".timeline li").forEach((li, i) => {
    li.style.transitionDelay = i * 80 + "ms";
    io.observe(li);
  });
}
