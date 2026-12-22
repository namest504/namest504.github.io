import { $, ask, esc, go, href, missing, notify } from './ui.js';
import { render as posts } from './posts.js';
import { render as media } from './media.js';
import { render as care } from './care.js';
import { render as people } from './people.js';

const modules = {
  buy: posts, gongsi: posts, advertise: media, terms: media, faq: care, asset: care, inquiry: care,
  login: people, mypage: people, notification: people, account: people,
};
const screens = new Set([
  'login', 'login/change-password', 'login/temp-password', 'mypage', 'mypage/log',
  'gongsi', 'gongsi/:id', 'gongsi/write', 'buy', 'buy/:id', 'buy/write',
  'inquiry', 'inquiry/:id', 'notification', 'advertise', 'advertise/:id', 'advertise/write', 'faq',
  'account', 'account/:id', 'account/write', 'account/log', 'terms', 'terms/:id', 'terms/write',
  'asset', 'asset/:id', 'asset/access',
]);
const subscreens = {
  mypage: [['mypage/log', '내 활동']],
  asset: [['asset/access', '접속 정보']],
  login: [['login', '로그인'], ['login/change-password', '첫 접속'], ['login/temp-password', '임시 비밀번호']],
};
const termPages = {
  PERSONAL_PRIVACY: 'privacy-policy', CUSTOMER_PRIVACY: 'customer-policy', CREDIT_USE_DISCLOSURE: 'trust-policy',
  CCTV_PRIVACY: 'media-policy', INFORMATION_BARRIER_POLICY: 'information-policy',
  FINANCIAL_CONSUMER_PROTECTION_CHARTER: 'customer-charter', FINANCIAL_CONSUMER_PROTECTION_GUIDE: 'customer-protection',
};

const params = new URLSearchParams(location.search);
const view = params.get('view') || 'buy';
const type = params.get('type') ?? '';
const [section, detail] = view.split('/');
const id = /^\d+$/.test(detail) ? Number(detail) : null;
const root = $('#work-area');
const known = screens.has(id === null ? view : view.replace(/\d+$/, ':id'));

// 메뉴와 하위 탭
const sideMenu = $('#side-menu');
const menuLinks = [...sideMenu.querySelectorAll('nav a')].map((link) => {
  const query = new URL(link.href).searchParams;
  return { view: query.get('view'), type: query.get('type') ?? '', label: link.textContent, link };
});
const tabs = known
  ? [
      ...menuLinks.filter((item) => item.view.split('/')[0] === section),
      ...(subscreens[section] ?? []).map(([path, label]) => ({ view: path, type: '', label })),
    ]
  : [];
const active =
  tabs.find((item) => item.view === view && item.type === type) ??
  tabs.find((item) => item.view === view) ??
  tabs.find((item) => item.view === section && item.type === type) ??
  tabs[0];
const currentLink = active?.link ?? menuLinks.find((item) => item.view === section)?.link;
currentLink?.setAttribute('aria-current', 'page');
if (active) {
  $('.context').textContent = active.label;
  document.title = `${active.label} | FIELD 관리자`;
}
if (tabs.length > 1) {
  $('#section-tabs').innerHTML = tabs
    .map((item) => `<a href="${esc(href(item.view, { type: item.type }))}"${item === active ? ' aria-current="page"' : ''}>${esc(item.label)}</a>`)
    .join('');
}

const SCROLL = 'field-admin:menu';
sideMenu.scrollTop = Number(sessionStorage.getItem(SCROLL));
sideMenu.addEventListener('click', () => sessionStorage.setItem(SCROLL, sideMenu.scrollTop));
const menuButton = $('.menu-btn');
const mask = $('.page-mask');
function toggleMenu(open) {
  document.body.classList.toggle('show-menu', open);
  menuButton.ariaExpanded = String(open);
  mask.hidden = !open;
  $('.workspace').inert = open;
  if (open) (currentLink ?? menuLinks[0].link).focus();
}
const closeMenu = () => {
  if (mask.hidden) return;
  toggleMenu(false);
  menuButton.focus();
};
menuButton.onclick = () => toggleMenu(true);
mask.onclick = closeMenu;
addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMenu();
});
matchMedia('(max-width: 960px)').onchange = closeMenu;

// 지금 편집하는 내용이 보이는 공개 화면
const publicViews = {
  buy: href('biz-information/auction-properties'),
  gongsi: active?.type ? href('company/public-information', { category: active.type }) : href('company/news'),
  advertise: active?.type === 'BANNER' ? '' : href('notice/popup-notice'),
  terms: href(`etc/${termPages[type] ?? 'privacy-policy'}`),
  faq: href('customer-support/faq'),
  asset: href('customer-support/asset-guardian'),
  inquiry: href('customer-support/inquiry'),
};
const publicLink = (url, label) =>
  `<a class="btn btn-outline-primary" href="${esc(`../${url}`)}" target="_blank" rel="noopener">${label}</a>`;
if (known && publicViews[section]) {
  const popup = section === 'advertise' && active.type === 'POPUP' ? publicLink('?popup=1', '팝업 보기') : '';
  $('#page-links').insertAdjacentHTML('afterbegin', popup + publicLink(publicViews[section], '게시 화면'));
}

// 데이터
const data = demoStore.read() ?? (await fetch('../seed.json').then((response) => response.json()));
const savedRevision = () => demoStore.read()?.revision ?? 0;
const outdated = () => savedRevision() !== (data.revision ?? 0);

function save(message) {
  if (outdated()) {
    notify('다른 탭에서 수정했습니다. 새로고침한 뒤 다시 저장하세요.');
    return false;
  }
  const { logs, revision = 0 } = data;
  const at = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
  data.logs = [{ at, actor: '시연 관리자', message }, ...logs];
  data.revision = revision + 1;
  try {
    demoStore.write(data);
  } catch (error) {
    Object.assign(data, { logs, revision });
    if (error.name !== 'QuotaExceededError') throw error;
    notify('저장 공간이 부족합니다. 첨부 용량을 줄여 주세요.');
    return false;
  }
  notify(message);
  return true;
}

/** 한 목록을 바꿔 저장한다. 저장하지 못하면 원래 값으로 돌린다. */
function commit(name, next, message) {
  const before = data[name];
  data[name] = next;
  if (save(message)) return true;
  data[name] = before;
  return false;
}

addEventListener('storage', (event) => {
  if (event.key === demoStore.key) notify('다른 탭에서 변경했습니다. 새로고침하면 반영됩니다.');
});
addEventListener('pageshow', (event) => {
  if (event.persisted && outdated()) location.reload();
});
$('#reset-demo').onclick = async () => {
  if (!(await ask('변경한 내용을 모두 지우고 처음 상태로 되돌릴까요?'))) return;
  localStorage.removeItem(demoStore.key);
  notify('처음 상태로 되돌렸습니다.');
  go('buy');
};

if (known) modules[section]({ view, params, id, root, data, save, commit });
else missing(root, '없는 화면입니다.', href('buy'));
