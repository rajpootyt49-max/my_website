const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;
const $ = (sel) => document.querySelector(sel);

/* ---------- Loader (short, never blocks content for long) ---------- */
const loader = $('#loader');
let loaderDone = false;
function hideLoader() {
  if (loaderDone) return;
  loaderDone = true;
  loader.classList.add('is-done');
  setTimeout(() => loader.remove(), 700);
}
if (reducedMotion) {
  loader.remove();
  loaderDone = true;
} else {
  const pct = $('#loaderPct'), bar = $('#loaderBar');
  const start = performance.now();
  (function tick(now) {
    if (loaderDone) return;
    const p = Math.min(100, Math.round(((now - start) / 1100) * 100));
    pct.textContent = `${p}%`;
    bar.style.transform = `scaleX(${p / 100})`;
    if (p < 100) requestAnimationFrame(tick);
    else setTimeout(hideLoader, 150);
  })(start);
  setTimeout(hideLoader, 2500); // safety net
}

/* ---------- 3D scene (loaded after the page so text appears first) ---------- */
function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

const sections = [...document.querySelectorAll('[data-shape]')];

if (hasWebGL()) {
  import('./scene.js')
    .then(({ createScene }) => {
      const scene = createScene($('#scene'), { reducedMotion });
      if (!scene) throw new Error('WebGL init failed');
      root.classList.add('has-webgl');
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            scene.morphTo(Number(entry.target.dataset.shape));
            scene.setLayout(entry.target.dataset.side || 'center');
          }
        },
        { rootMargin: '-45% 0px -45% 0px' },
      );
      sections.forEach((s) => observer.observe(s));
    })
    .catch(() => root.classList.add('no-webgl'));
} else {
  root.classList.add('no-webgl');
}

/* ---------- Navigation ---------- */
const toggle = $('#navToggle');
const links = $('#navLinks');
toggle.addEventListener('click', () => {
  const open = toggle.getAttribute('aria-expanded') !== 'true';
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  links.classList.toggle('is-open', open);
});
links.addEventListener('click', (e) => {
  if (e.target.closest('a')) {
    toggle.setAttribute('aria-expanded', 'false');
    links.classList.remove('is-open');
  }
});
const nav = $('.nav');
const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 20);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* ---------- Reveal on scroll ---------- */
if (!reducedMotion && 'IntersectionObserver' in window) {
  const items = document.querySelectorAll('.card, .steps li, .price, .why > div, details, .panel');
  items.forEach((el) => el.classList.add('reveal'));
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) {
        e.target.classList.add('is-visible');
        io.unobserve(e.target);
      }
    },
    { threshold: 0.15 },
  );
  items.forEach((el) => io.observe(el));
}

/* ---------- API helper ---------- */
async function post(url, data) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  let json;
  try {
    json = await res.json();
  } catch {
    json = { ok: false, errors: ['Server is not responding. Please try WhatsApp.'] };
  }
  return json;
}

const pkr = (n) => `PKR ${Math.round(n).toLocaleString('en-PK')}`;
const leadForm = $('#leadForm');

/* ---------- Savings calculator (backend: POST /api/quote) ---------- */
const quoteForm = $('#quoteForm');
quoteForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(quoteForm));
  const btn = quoteForm.querySelector('button');
  const err = $('#quoteError');
  err.textContent = '';
  btn.disabled = true;
  btn.textContent = 'Calculating…';
  try {
    const q = await post('/api/quote', data);
    if (!q.ok) {
      err.textContent = q.errors.join(' ');
      return;
    }
    $('#rSaving').textContent = q.monthlySaving > 0 ? pkr(q.monthlySaving) : 'PKR 0';
    $('#rKw').textContent = `${q.systemKw} kW · ${q.panels} panels`;
    $('#rFee').textContent = pkr(q.subscription);
    $('#rGrid').textContent = pkr(q.remainingGridBill);
    $('#rYear').textContent = pkr(Math.max(0, q.yearlySaving));
    $('#rBackup').textContent = q.plan.backupHours ? `~${q.plan.backupHours} hours` : 'Not included';
    $('#rCo2').textContent = `${q.co2KgPerYear.toLocaleString('en-PK')} kg`;
    $('#quoteResult').hidden = false;
    // carry the numbers into the contact form
    leadForm.plan.value = q.plan.key;
    leadForm.monthlyBill.value = Math.round(q.currentBill);
  } catch {
    err.textContent = 'Could not reach the server. Please check your internet and try again.';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Calculate';
  }
});

// "Choose plan" buttons preselect the plan in the contact form.
document.querySelectorAll('[data-plan]').forEach((a) =>
  a.addEventListener('click', () => (leadForm.plan.value = a.dataset.plan)),
);

/* ---------- Contact / lead form (backend: POST /api/leads) ---------- */
leadForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#leadError'), ok = $('#leadOk');
  err.textContent = ok.textContent = '';
  if (!leadForm.checkValidity()) {
    err.textContent = 'Please fill in your name, mobile number and area.';
    leadForm.reportValidity();
    return;
  }
  const btn = leadForm.querySelector('button[type="submit"]');
  btn.disabled = true;
  btn.textContent = 'Sending…';
  try {
    const r = await post('/api/leads', Object.fromEntries(new FormData(leadForm)));
    if (r.ok) {
      leadForm.reset();
      ok.textContent = 'Thank you! Our engineer will call you within one working day.';
    } else {
      err.textContent = r.errors.join(' ');
    }
  } catch {
    err.textContent = 'Could not send. Please message us on WhatsApp instead.';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Request free survey';
  }
});

/* ---------- WhatsApp links get a ready-made message ---------- */
const waText = encodeURIComponent('Assalam o Alaikum NoorGrid! I want a free solar survey for my home.');
document.querySelectorAll('.js-whatsapp').forEach((a) => {
  a.href = `${a.href.split('?')[0]}?text=${waText}`;
});

$('#year').textContent = new Date().getFullYear();
