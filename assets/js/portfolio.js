(() => {
  const root = document.documentElement;
  const body = document.body;
  const intro = document.querySelector('.intro');
  const projects = [...document.querySelectorAll('.cases article')];
  const projectLinks = new Map([...document.querySelectorAll('.work-items a')].map((a) => [a.hash, a]));
  const motion = matchMedia(
    '(prefers-reduced-motion: no-preference) and (min-width: 721px) and (min-height: 640px) and (min-aspect-ratio: 4/5)',
  );
  const language = document.querySelector('.language');
  const translations = [...document.querySelectorAll('[data-en]')].map((node) => [node, ...node.childNodes]);
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  let frame = 0;
  let currentLink;
  let currentCategory;

  function highlight(project) {
    const link = projectLinks.get('#' + project.id);
    if (link === currentLink) return;
    currentLink?.removeAttribute('aria-current');
    currentLink = link;
    currentLink.setAttribute('aria-current', 'location');
    const category = document.getElementById(project.parentElement.getAttribute('aria-labelledby'));
    if (category === currentCategory) return;
    currentCategory?.removeAttribute('aria-current');
    currentCategory = category;
    currentCategory.setAttribute('aria-current', 'true');
  }

  function paint() {
    frame = 0;
    const height = window.innerHeight;
    const hero = intro.getBoundingClientRect();
    const bounds = projects.map((item) => item.getBoundingClientRect());
    const atEnd = window.scrollY + height >= root.scrollHeight - 1;
    const selected = atEnd ? projects.length - 1 : bounds.findLastIndex((rect) => rect.top <= height * 0.48);
    body.classList.toggle('floating', window.scrollY > 80);
    highlight(projects[Math.max(0, selected)]);
    if (!motion.matches) return;
    if (hero.bottom > 0) {
      const depth = clamp(-hero.top / (hero.height - height), 0, 1);
      intro.style.setProperty('--depth', depth);
    }
    bounds.forEach(({ top, bottom }, i) => {
      if (top <= height && bottom >= 0)
        projects[i].style.setProperty('--reveal', clamp((top - height * 0.18) / height, -1, 1));
    });
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function reset() {
    intro.removeAttribute('style');
    for (const project of projects) project.style.removeProperty('--reveal');
    schedule();
  }
  function translate(english) {
    root.lang = english ? 'en' : 'ko';
    for (const [node, ...original] of translations) {
      if (english) node.textContent = node.dataset.en;
      else node.replaceChildren(...original);
    }
    for (const button of language.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', button.lang === root.lang);
    }
    schedule();
  }
  const viewer = document.querySelector('.app-view');
  const wide = matchMedia('(min-width: 601px) and (min-height: 560px)');
  const closeViewer = () => viewer.close();
  viewer.querySelector('button').addEventListener('click', closeViewer);
  for (const link of document.querySelectorAll('[data-mobile]')) {
    link.addEventListener('click', (event) => {
      if (!wide.matches || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const frame = document.createElement('iframe');
      frame.src = link.href;
      frame.title = link.innerText;
      frame.addEventListener('load', () => {
        const app = frame.contentDocument;
        if (!app) return;
        app.addEventListener('keydown', (e) => {
          if (e.key === 'Escape' && !app.querySelector('dialog[open]')) closeViewer();
        });
        app.addEventListener('click', (e) => {
          const target = e.target.closest('a');
          if (!target || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          if (target.pathname === location.pathname && target.hash === '#rpm') {
            e.preventDefault();
            closeViewer();
          } else if (target.pathname === '/rpm/admin/') {
            target.target = '_top';
          }
        });
      });
      viewer.append(frame);
      viewer.addEventListener('close', () => frame.remove(), { once: true });
      viewer.showModal();
    });
  }
  language.hidden = false;
  function syncLanguage() {
    const english = new URLSearchParams(location.search).get('lang') === 'en';
    if (english !== (root.lang === 'en')) translate(english);
  }
  syncLanguage();
  window.addEventListener('popstate', syncLanguage);
  language.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button || button.lang === root.lang) return;
    translate(button.lang === 'en');
    const url = new URL(location.href);
    if (root.lang === 'en') url.searchParams.set('lang', 'en');
    else url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  });
  motion.addEventListener('change', reset);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', reset, { passive: true });
  window.addEventListener('pageshow', reset);
  reset();
})();
