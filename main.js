// OG Derma — horizontal homepage exploration
// Desktop/tablet: vertical scroll drives a horizontal track (sticky + translateX).
// Phone (<=760px): normal vertical page; card rows swipe sideways (CSS scroll-snap).
(() => {
  const hs = document.getElementById('hs');
  const track = document.getElementById('track');
  const panels = [...track.querySelectorAll('.panel')];
  const named = panels.filter(p => p.dataset.name);
  const fill = document.getElementById('fill');
  const ruler = document.getElementById('ruler');
  const numEl = document.getElementById('panelNum');
  const nameEl = document.getElementById('panelName');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(max-width: 760px)');
  const parallax = [...track.querySelectorAll('[data-speed]')].map(el => ({ el, speed: +el.dataset.speed, panel: el.closest('.panel') }));

  document.getElementById('panelTotal').textContent = String(named.length).padStart(2, '0');

  let max = 0, x = 0, target = 0, current = -1;

  // On phones the sticky box itself scrolls sideways (native swipe); the page never scrolls down.
  const scroller = hs.querySelector('.hs-sticky');

  function layout() {
    if (phone.matches) {
      hs.style.height = '';
      track.style.transform = '';
      parallax.forEach(p => p.el.style.transform = '');
      max = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
    } else {
      scroller.scrollLeft = 0;
      max = Math.max(0, track.scrollWidth - innerWidth);
      hs.style.height = (max + innerHeight) + 'px';
    }
    ruler.querySelectorAll('.tick').forEach(t => t.remove());
    named.forEach(p => {
      const t = document.createElement('button');
      t.className = 'tick';
      t.type = 'button';
      t.setAttribute('aria-label', 'Go to ' + p.dataset.name);
      t.style.left = (max ? Math.min(p.offsetLeft / max, 1) * 100 : 0) + '%';
      t.addEventListener('click', () => goTo(p));
      ruler.appendChild(t);
    });
    readScroll();
  }

  function readScroll() {
    target = Math.min(max, Math.max(0, scrollY - hs.offsetTop));
  }

  function goTo(panel) {
    if (phone.matches) {
      scroller.scrollTo({ left: Math.min(panel.offsetLeft, max), behavior: reduce ? 'auto' : 'smooth' });
      return;
    }
    const left = Math.min(panel.offsetLeft, max);
    scrollTo({ top: hs.offsetTop + left, behavior: reduce ? 'auto' : 'smooth' });
  }

  function frame() {
    if (phone.matches) {
      x = scroller.scrollLeft;
    } else {
      x += (target - x) * (reduce ? 1 : 0.1);
      if (Math.abs(target - x) < 0.1) x = target;
      const vel = target - x;
      const skew = reduce ? 0 : Math.max(-3, Math.min(3, vel * -0.012));
      track.style.transform = `translate3d(${-x}px,0,0) skewX(${skew}deg)`;

      const vc = x + innerWidth / 2;
      for (const p of parallax) {
        const pc = p.panel.offsetLeft + p.panel.offsetWidth / 2;
        p.el.style.transform = `translate3d(${(pc - vc) * p.speed}px,0,0)`;
      }
    }
    {
      fill.style.width = (max ? (x / max) * 100 : 0) + '%';

      let idx = 0;
      named.forEach((p, i) => { if (p.offsetLeft <= x + innerWidth * 0.5) idx = i; });
      if (idx !== current) {
        current = idx;
        numEl.textContent = String(idx + 1).padStart(2, '0');
        nameEl.textContent = named[idx].dataset.name;
      }
    }
    requestAnimationFrame(frame);
  }

  addEventListener('scroll', readScroll, { passive: true });
  addEventListener('resize', layout);
  addEventListener('load', layout);
  phone.addEventListener('change', layout);
  if (document.fonts) document.fonts.ready.then(layout);

  // trackpad sideways swipe → move along the track (desktop only)
  addEventListener('wheel', e => {
    if (phone.matches) { scroller.scrollLeft += e.deltaY + e.deltaX; return; }
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) scrollBy(0, e.deltaX);
  }, { passive: true });

  // Phone: only up/down swipes move the page. Finger up → go right; finger down → go back. Left/right swipes do nothing.
  let last = null, lastT = 0, vel = 0, glide = 0;
  scroller.addEventListener('touchstart', e => {
    if (!phone.matches) return;
    cancelAnimationFrame(glide);
    const t = e.touches[0];
    last = { x: t.clientX, y: t.clientY };
    lastT = performance.now();
    vel = 0;
  }, { passive: true });
  scroller.addEventListener('touchmove', e => {
    if (!phone.matches || !last) return;
    const t = e.touches[0], now = performance.now();
    // Only the vertical part of a swipe counts; sideways finger movement is ignored.
    const d = (last.y - t.clientY) * 1.3;
    scroller.scrollLeft += d;
    const dt = Math.max(1, now - lastT);
    vel = vel * 0.6 + (d / dt) * 0.4;
    last = { x: t.clientX, y: t.clientY };
    lastT = now;
  }, { passive: true });
  scroller.addEventListener('touchend', () => {
    if (!phone.matches || !last) return;
    last = null;
    if (reduce) return;
    let v = vel * 16;
    const step = () => {
      if (Math.abs(v) < 0.4) return;
      scroller.scrollLeft += v;
      v *= 0.94;
      glide = requestAnimationFrame(step);
    };
    glide = requestAnimationFrame(step);
  }, { passive: true });

  addEventListener('keydown', e => {
    if (phone.matches || e.target.matches('input, textarea')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); scrollBy({ top: innerWidth * 0.6, behavior: 'smooth' }); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); scrollBy({ top: -innerWidth * 0.6, behavior: 'smooth' }); }
  });

  document.querySelectorAll('a.jump').forEach(a => a.addEventListener('click', e => {
    const el = document.querySelector(a.getAttribute('href'));
    if (!el) return;
    e.preventDefault();
    goTo(el.closest('.panel') || el);
  }));

  // ---------- toast ----------
  const toastEl = document.getElementById('toast');
  let toastT;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  // ---------- bag ----------
  let bag = 0;
  const bagBtn = document.getElementById('bag');
  function addToBag(name, btn) {
    bag++;
    document.getElementById('bagCount').textContent = bag;
    bagBtn.classList.remove('bump'); void bagBtn.offsetWidth; bagBtn.classList.add('bump');
    if (btn) { btn.classList.add('done'); btn.textContent = '✓ Added'; }
    toast(name + ' added to your bag');
  }
  document.querySelectorAll('.add').forEach(b => b.addEventListener('click', () => addToBag(b.dataset.name, b)));
  bagBtn.addEventListener('click', () => toast(bag ? `${bag} item${bag > 1 ? 's' : ''} in your bag` : 'Your bag is empty'));
  document.getElementById('searchBtn').addEventListener('click', () => toast('Search is coming in a later exploration'));

  // ---------- label tiles ----------
  document.querySelectorAll('.el').forEach(el => el.addEventListener('click', () => el.classList.toggle('flip')));

  // ---------- routine ----------
  const SUN = ['Protect', 'Your sunscreen', "Any broad-spectrum sunscreen. We don't make one yet, so use one you like."];
  const R = {
    oily: {
      combo: 'Acne + Oily Routine',
      steps: [['Cleanse', 'Acne + Oily Cleanser', 'Wet your face, massage a small amount for 30 to 60 seconds, rinse.'],
              ['Treat', 'Acne + Oily Serum', '2 to 3 drops on clean skin. Let it sink in.']]
    },
    combination: {
      combo: 'Pigmentation + Combination Routine',
      steps: [['Cleanse', 'Pigmentation + Combination Cleanser', 'Wet your face, massage a small amount for 30 to 60 seconds, rinse.'],
              ['Treat', 'Pigmentation + Combination Serum', '2 to 3 drops on clean skin. Let it sink in.']]
    }
  };
  let skin = 'oily', night = false;
  const stepsEl = document.getElementById('steps');
  const comboCard = document.getElementById('comboCard');
  function renderSteps() {
    const r = R[skin];
    if (!r) {
      stepsEl.innerHTML = `<div class="step none swap"><span class="display">Not yet.</span><p>We don't make a product for ${skin} skin yet. We'd rather tell you that than sell you the wrong one.</p></div>`;
      comboCard.hidden = true;
      return;
    }
    const list = night ? r.steps : [...r.steps, SUN];
    stepsEl.innerHTML = list.map((s, i) =>
      `<div class="step swap${s === SUN ? ' ext' : ''}"><span class="display">${i + 1}</span><b>${s[0]}</b><em>${s[1]}</em><p>${s[2]}</p></div>`).join('');
    comboCard.hidden = false;
    document.getElementById('comboName').textContent = r.combo;
  }
  document.querySelectorAll('.st').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.st').forEach(x => x.classList.toggle('on', x === b));
    skin = b.dataset.type;
    renderSteps();
  }));
  const sw = document.getElementById('dayNight');
  sw.addEventListener('click', () => {
    night = !night;
    sw.setAttribute('aria-pressed', night);
    document.getElementById('p-routine').classList.toggle('night', night);
    renderSteps();
  });
  document.getElementById('comboAdd').addEventListener('click', () => addToBag(R[skin].combo));
  renderSteps();

  // ---------- signup ----------
  document.getElementById('signup').addEventListener('submit', e => {
    e.preventDefault();
    e.target.reset();
    toast("You're on the list");
  });

  layout();
  requestAnimationFrame(frame);
})();
