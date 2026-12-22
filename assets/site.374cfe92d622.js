'use strict';

const one = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function chooseLanguage(chooser) {
  const links = all('a[hreflang]', chooser);
  const preferred = navigator.languages || [navigator.language];
  const find = code => links.find(a => a.hreflang.toLowerCase() === code.toLowerCase());
  const match = preferred.map(code => find(code) || find(code.split('-')[0])).find(Boolean);
  location.replace((match || find(chooser.dataset.default) || links[0]).href + location.search + location.hash);
}

function navigation(header) {
  const panels = all('details', header);
  const menu = one('.menu', header);
  const language = one('.locale', header);
  header.classList.add('interactive');
  const toggle = one('summary', menu);
  function close(panel, returnFocus = false) {
    panel.open = false;
    if (returnFocus) one('summary', panel).focus();
  }
  panels.forEach(panel => {
    panel.addEventListener('toggle', () => {
      if (panel.open) panels.filter(other => other !== panel).forEach(other => close(other));
    });
  });
  document.addEventListener('click', event => {
    for (const panel of panels) {
      if (panel.open && (!panel.contains(event.target) || event.target.closest('a'))) close(panel);
    }
  });
  document.addEventListener('focusin', event => {
    if (language && !language.contains(event.target)) close(language);
    if (!header.contains(event.target)) close(menu);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') panels.filter(panel => panel.open).forEach(panel => close(panel, true));
    if (event.key === 'Tab' && menu.open) {
      const last = all('nav > a', menu).pop();
      if (event.shiftKey && document.activeElement === toggle) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        toggle.focus();
      }
    }
  });
  for (const a of all('.languages a')) {
    const sync = () => {
      const current = one('.menu [data-section][aria-current]');
      a.hash = one('.hero') ? (current?.dataset.section || '') : location.hash;
    };
    for (const event of ['pointerdown', 'focus', 'auxclick', 'click']) a.addEventListener(event, sync);
  }
  if (document.body.classList.contains('journal')) {
    all('[data-section="devlog"]').forEach(a => a.setAttribute('aria-current', 'location'));
  }
}

function staging() {
  const hero = one('.hero');
  const bar = one('.mast');
  const sections = all('main > section[id]');
  const links = all('[data-section]');
  const clamp = n => Math.max(0, Math.min(1, n));
  let scheduled = false;
  let active = '';
  function update() {
    scheduled = false;
    const height = window.innerHeight;
    const heroBox = hero.getBoundingClientRect();
    const barHeight = bar.offsetHeight;
    const current = sections.filter(s => s.getBoundingClientRect().top <= barHeight + height * .28).pop();
    const id = current ? current.id : '';
    if (active !== id) {
      const listed = sections.slice(0, sections.indexOf(current) + 1)
        .filter(section => one('.quick [data-section="' + section.id + '"]')).pop();
      links.forEach(a => {
        if (a.dataset.section === (a.closest('.quick') ? listed?.id : id)) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
      active = id;
    }

    const fraction = clamp(-heroBox.top / heroBox.height);
    bar.classList.toggle('solid', fraction > .55 || (fraction > .12 && reduced.matches));
  }

  function schedule() {
    if (!scheduled) requestAnimationFrame(update);
    scheduled = true;
  }
  addEventListener('scroll', schedule, {passive: true});
  addEventListener('resize', schedule);
  reduced.addEventListener('change', schedule);
  document.fonts.ready.then(schedule);
  schedule();
}

function world() {
  const scene = one('.world');
  const list = document.createElement('div');
  list.className = 'tabs';
  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-label', one('h2', scene).textContent);
  const regions = all('.region', scene);
  const tabs = regions.map((region, index) => {
    const tab = document.createElement('button');
    tab.textContent = one('h3', region).textContent;
    const rebuild = region.dataset.rebuild;
    if (rebuild) {
      const label = document.createElement('span');
      label.textContent = rebuild;
      label.className = 'sr';
      tab.classList.add('rebuild');
      tab.append(' ', label);
    }
    tab.id = 'land-' + index;
    region.id = 'panel-' + index;
    region.setAttribute('role', 'tabpanel');
    region.setAttribute('aria-labelledby', tab.id);
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', region.id);
    list.append(tab);
    const strip = one('.photos', region);
    const photos = all('.photo', strip);
    if (photos.length) {
      const fragment = one('template', region).content;
      const frame = one('.frame', fragment);
      const zoom = one('.zoom', frame);
      const steps = all('.step', frame);
      const caption = one('.caption', fragment);
      const dialog = one('dialog', fragment);
      const pictures = photos.map(photo => one('picture', photo));
      const labels = photos.map(photo => one('.caption', photo));
      let current = 0;
      const buttons = photos.map((photo, i) => {
        const button = document.createElement('button');
        const thumb = pictures[i].cloneNode(true);
        all('[sizes]', thumb).forEach(el => { el.sizes = '112px'; });
        all('[sizes]', pictures[i]).forEach(el => { el.sizes = '100vw'; });
        button.append(thumb);
        button.onclick = () => select(i);
        photo.replaceWith(button);
        return button;
      });
      const offset = delta => (current + delta + photos.length) % photos.length;
      function updateDialog() {
        one('figure', dialog).replaceChildren(pictures[current].cloneNode(true), labels[current].cloneNode(true));
      }
      function select(i) {
        current = i;
        zoom.replaceChildren(pictures[i]);
        caption.replaceChildren(...labels[i].cloneNode(true).childNodes);
        buttons.forEach((button, j) => button.setAttribute('aria-pressed', String(i === j)));
        steps.forEach((step, j) => {
          const target = offset(j ? 1 : -1);
          const name = one('img', pictures[target]).alt;
          step.setAttribute('aria-label', (j ? '\u2192 ' : '\u2190 ') + name + ' (' + (target + 1) + '/' + photos.length + ')');
        });
        if (dialog.open) updateDialog();
      }
      steps.forEach((step, j) => {
        step.hidden = photos.length === 1;
        step.onclick = () => select(offset(j ? 1 : -1));
      });
      region.onkeydown = event => {
        const delta = {ArrowLeft: -1, ArrowRight: 1}[event.key];
        if (!delta || event.altKey || event.metaKey || event.ctrlKey) return;
        event.preventDefault();
        select(offset(delta));
      };
      let start;
      frame.ontouchstart = event => {
        start = event.touches.length === 1 ? event.touches[0] : null;
      };
      frame.ontouchend = event => {
        if (!start) return;
        const end = event.changedTouches[0];
        const dx = end.clientX - start.clientX;
        const dy = end.clientY - start.clientY;
        start = null;
        if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
        event.preventDefault();
        select(offset(dx < 0 ? 1 : -1));
      };
      zoom.onclick = () => {
        updateDialog();
        dialog.showModal();
      };
      one('button', dialog).onclick = () => dialog.close();
      strip.before(frame);
      strip.after(caption, dialog);
      select(0);
    }
    tab.onclick = () => {
      tabs.forEach((item, i) => {
        regions[i].setAttribute('aria-hidden', String(i !== index));
        item.tabIndex = i === index ? 0 : -1;
        item.setAttribute('aria-selected', String(i === index));
      });
    };
    tab.onkeydown = event => {
      const count = tabs.length;
      const target = {ArrowLeft: (index + count - 1) % count, ArrowRight: (index + 1) % count,
                      Home: 0, End: count - 1}[event.key];
      if (!Number.isInteger(target)) return;
      event.preventDefault();
      tabs[target].focus();
      tabs[target].click();
    };
    return tab;
  });
  one('.intro', scene).append(list);
  scene.classList.add('interactive');
  tabs[0].click();
}

function counters() {
  if (!window.IntersectionObserver || reduced.matches) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const node = entry.target;
      observer.unobserve(node);
      const final = Number(node.textContent);
      const start = performance.now();
      function count(now) {
        const part = reduced.matches ? 1 : Math.min(1, Math.max(0, now - start) / 1050);
        node.textContent = Math.round(final * (1 - (1 - part) ** 3));
        if (part < 1) requestAnimationFrame(count);
      }
      requestAnimationFrame(count);
    }
  }, {threshold: .4});
  all('[data-count]').forEach(node => observer.observe(node));
}

function share() {
  const copy = one('.copy');
  const label = copy.textContent;
  let reset;
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    const url = location.href.split('#')[0];
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const input = document.createElement('textarea');
      input.value = url;
      input.className = 'sr';
      document.body.append(input);
      input.select();
      let done = false;
      try { done = document.execCommand('copy'); } catch { /* manual fallback below */ }
      input.remove();
      copy.focus();
      if (!done) {
        window.prompt(copy.dataset.manual, url);
        return;
      }
    }
    copy.textContent = copy.dataset.success;
    clearTimeout(reset);
    reset = setTimeout(() => { copy.textContent = label; }, 2000);
  });
}

function initialise(fn, element) {
  try {
    fn(element);
  } catch (error) {
    console.error(fn.name, error);
  }
}

if (one('[data-default]')) initialise(chooseLanguage, one('[data-default]'));
if (one('.mast')) initialise(navigation, one('.mast'));
if (one('.hero')) {
  for (const fn of [world, share, counters, staging]) initialise(fn);
}
