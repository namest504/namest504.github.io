import { guide } from './guide.js';
import { support } from './support.js';

const { esc, image, attachment, link, today } = demoStore;
const $ = (selector) => document.querySelector(selector);
const root = $('#content');
const params = new URLSearchParams(location.search);
const view = params.get('view') || '';
const auction = 'biz-information/auction-properties';
const news = 'company/news';
const disclosure = 'company/public-information';
const popup = 'notice/popup-notice';
const terms = {
  'etc/privacy-policy': 'PERSONAL_PRIVACY',
  'etc/customer-policy': 'CUSTOMER_PRIVACY',
  'etc/trust-policy': 'CREDIT_USE_DISCLOSURE',
  'etc/media-policy': 'CCTV_PRIVACY',
  'etc/information-policy': 'INFORMATION_BARRIER_POLICY',
  'etc/customer-charter': 'FINANCIAL_CONSUMER_PROTECTION_CHARTER',
  'etc/customer-protection': 'FINANCIAL_CONSUMER_PROTECTION_GUIDE',
};
const data = demoStore.read() || (await fetch('seed.json').then((r) => r.json()));
const { Region, DisposalAuctionCategory: types, DisclosureType } = data.enums;
const states = {
  ...data.enums.DisposalAuctionStatus,
  IN_PROGRESS: '진행 중',
  CONTRACT_AVAILABLE: '수의계약 가능',
  CONTRACT_IN_PROGRESS: '계약 진행',
  COMPLETED: '매각 완료',
};
const sections = {
  회사소개: {
    'company/introduction': '회사 소개',
    'company/management': '경영진',
    'company/code-of-ethics': '윤리강령',
    'company/location': '오시는 길',
    'company/recruit': '채용 안내',
  },
  신탁업무: {
    'biz-guide/real-estate-trust': '부동산신탁이란?',
    'biz-guide/land-trust': '토지신탁',
    'biz-guide/managed-land-trust': '관리형 토지신탁',
    'biz-guide/collateral-trust': '담보신탁',
    'biz-guide/distributal-management-trust': '분양관리신탁',
    'biz-guide/management-trust': '관리신탁',
    'biz-guide/disposal-trust': '처분신탁',
    'biz-guide/agency-office': '대리사무',
    'biz-guide/consulting': '컨설팅',
    'biz-guide/value-plus': '개발 상담',
  },
  '매각·공매': { [auction]: '매각·공매 공고', 'real-estate-information/institutions': '부동산 관련 기관' },
  '공시·소식': { [disclosure]: '공시자료', [news]: '회사소식', [popup]: '공지사항' },
  고객지원: {
    'customer-support/faq': '자주 묻는 질문',
    'customer-support/inquiry': '1:1 문의',
    'customer-support/protection': '금융소비자 보호',
    'customer-support/asset-guardian': '익명 제보',
    'customer-support/provision-check': '개인신용정보 이용·제공 내역',
    'customer-support/group-check': '계열사 정보 제공 내역',
  },
  '이용 안내': Object.fromEntries(Object.entries(terms).map(([key, type]) => [key, data.termNames[type]])),
};
const publications = {
  [auction]: data.buy,
  [news]: data.news,
  [disclosure]: data.disclosures,
  [popup]: data.ads.filter((a) => a.type === 'POPUP').sort((a, b) => b.id - a.id),
};
const detail = view.match(/^([a-z/-]+)-detail\/(\d+)$/);
const page = detail ? detail[1] : view.replace(/-write$/, '');
const group = Object.keys(sections).find((key) => Object.hasOwn(sections[key], page));
const name = view === 'customer-support/asset-guardian-write' ? '제보 작성' : sections[group]?.[page];
const arrow = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 12h18m-8-8 8 8-8 8"/></svg>';
const date = (value) => value?.replaceAll('-', '. ') || '';
const postDate = (row) => date(row.date || row.start);
const visible = (key) => publications[key].filter((row) => row.visible);
const selected = (a, b) => (a === b ? 'aria-current="page"' : '');
function nav(items) {
  return Object.entries(items)
    .map(([route, label]) => `<a href="?view=${route}" ${selected(route, page)}>${esc(label)}</a>`)
    .join('');
}
$('.primary-nav').innerHTML = Object.entries(sections)
  .slice(0, 5)
  .map(([label, items]) => `<a href="?view=${Object.keys(items)[0]}" ${selected(label, group)}>${label}</a>`)
  .join('');
$('.map-groups').innerHTML = Object.entries(sections)
  .map(([label, items]) => `<section><h2>${label}</h2>${nav(items)}</section>`)
  .join('');
$('.site-footer nav').innerHTML = nav(sections['이용 안내']);
$('.menu-button').onclick = () => $('#sitemap').showModal();
$('.map-heading button').onclick = () => $('#sitemap').close();
$('#sitemap').onclick = (e) => {
  if (e.target === e.currentTarget) e.currentTarget.close();
};

function heading() {
  document.title = `${name} · FIELD`;
  const head = $('#page-heading');
  head.hidden = false;
  head.innerHTML = `<div class="field-width"><p><a href="./">홈</a> / ${group}</p><h1>${name}</h1><nav aria-label="${group}">${nav(sections[group])}</nav></div>`;
  const current = head.querySelector('[aria-current]');
  if (current)
    current.parentNode.scrollLeft = Math.max(0, current.offsetLeft - current.parentNode.offsetLeft - 18);
  root.className = 'field-width inner-page';
}
function miss() {
  root.innerHTML =
    '<div class="field-empty">공개된 내용을 찾을 수 없습니다.<a href="./">홈으로 돌아가기</a></div>';
}
const status = (row) => `<span class="tag" data-state="${esc(row.status)}">${esc(states[row.status])}</span>`;
function postPath(key, row) {
  const q = new URLSearchParams(params);
  q.set('view', `${key}-detail/${row.id}`);
  return '?' + esc(q.toString().replaceAll('%2F', '/'));
}
function cards(rows) {
  return rows
    .map(
      (row) => `<a class="property" href="${postPath(auction, row)}">
    <div class="picture"><img src="${image(row.image) || 'facade.webp'}" alt="" width="760" height="506">${status(row)}</div>
    <span class="meta">${esc(Region[row.region])} · ${esc(types[row.category] || '기타')}</span>
    <strong>${esc(row.title)}</strong><time>${postDate(row)}</time></a>`,
    )
    .join('');
}
function lines(key, rows) {
  return rows
    .map(
      (row) =>
        `<a class="board-row" href="${postPath(key, row)}">${key === disclosure ? `<span>${esc(DisclosureType[row.type])}</span>` : ''}${key === news && image(row.image) ? `<img src="${image(row.image)}" alt="">` : ''}<strong>${esc(row.title)}</strong><time>${postDate(row)}</time>${arrow}</a>`,
    )
    .join('');
}
function home() {
  const featured = visible(auction)
    .filter((r) => ['IN_PROGRESS', 'CONTRACT_AVAILABLE'].includes(r.status))
    .slice(0, 4);
  const banners = data.ads
    .filter((a) => a.type === 'BANNER' && a.visible && image(a.image) && a.start <= today() && a.end >= today())
    .sort((a, b) => b.id - a.id);
  const links = [
    [auction + '&category=IN_PROGRESS', '진행 중인 공매'],
    [auction + '&category=CONTRACT_AVAILABLE', '수의계약 가능'],
    ['biz-guide/real-estate-trust', '신탁 상품 안내'],
    ['customer-support/inquiry', '1:1 문의'],
  ];
  const shapes = [
    'M3 21h18M5 20V5l9-2v18m0-12 5 2v10M9 8v1m0 3v1m0 3v1',
    'M5 4h14v16H5zM8 8h8M8 12h5m-5 4h2',
    'M3 4q5-1 9 2 4-3 9-2v15q-5-1-9 2-4-3-9-2zM12 6v15',
    'M3 4h18v13H9l-5 4v-4H3zM7 9h10M7 12h6',
  ];
  root.innerHTML = `<section class="panorama" aria-label="공매 검색">
    <img class="panorama-img active" src="coast.webp" alt="" fetchpriority="high"><img class="panorama-img" src="facade.webp" alt="">
    <div class="field-width billboard"><h1>매각·공매 물건 찾기</h1>
      <form class="find-property" action="./" role="search"><input type="hidden" name="view" value="${auction}"><input type="search" name="q" aria-label="공매 검색어" placeholder="지역이나 건물명을 입력하세요" maxlength="80"><button aria-label="검색"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg></button></form>
      <div class="slide-controls"><button aria-label="첫 번째 배경" aria-pressed="true">01</button><button aria-label="두 번째 배경" aria-pressed="false">02</button><button class="pause" aria-label="배경 정지"></button></div>
    </div></section>
    <nav class="field-width shortcuts" aria-label="바로가기">${links.map(([route, label], i) => `<a href="?view=${route}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${shapes[i]}"/></svg>${label}${arrow}</a>`).join('')}</nav>
    <div class="field-width"><section class="recent"><div class="block-title"><h2>최근 공매 공고</h2><a href="?view=${auction}">전체 보기 ${arrow}</a></div><div class="results">${cards(featured) || '<p>현재 진행 중인 공고가 없습니다.</p>'}</div></section>
    <div class="bulletins">${[news, disclosure].map((k) => `<section><div class="block-title"><h2>${sections['공시·소식'][k]}</h2><a href="?view=${k}">전체 보기 ${arrow}</a></div>${lines(k, visible(k).slice(0, 3))}</section>`).join('')}</div>
    <div class="promos">${banners.map((a) => `<a href="${esc(link(a.link) || '?view=' + popup)}"><img alt="${esc(a.title)}" src="${image(a.image)}" loading="lazy"></a>`).join('')}</div></div>`;
  const backdrop = [...document.querySelectorAll('.panorama-img')];
  const toggles = [...document.querySelectorAll('.slide-controls [aria-pressed]')];
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  let running = !quiet.matches,
    active = 0,
    timer;
  function switchTo(i) {
    active = i;
    backdrop.forEach((img, n) => {
      img.classList.toggle('active', n === i);
      toggles[n].setAttribute('aria-pressed', n === i);
    });
  }
  function play(on) {
    clearInterval(timer);
    running = on;
    $('.pause').setAttribute('aria-label', on ? '배경 정지' : '배경 재생');
    $('.pause').textContent = on ? 'Ⅱ' : '▶';
    $('.panorama').classList.toggle('paused', !on);
    if (on) timer = setInterval(() => switchTo(1 - active), 8500);
  }
  toggles.forEach(
    (b, i) =>
      (b.onclick = () => {
        switchTo(i);
        play(false);
      }),
  );
  $('.pause').onclick = () => play(!running);
  quiet.onchange = () => play(!quiet.matches);
  play(running);
  if (params.get('popup') === '1') {
    const items = visible(popup).filter((r) => r.start <= today() && today() <= r.end);
    const box = document.createElement('dialog');
    box.className = 'field-notices';
    box.innerHTML = `<div class="block-title"><h2>공지사항</h2><button>닫기</button></div>${lines(popup, items) || '현재 게시된 팝업이 없습니다.'}`;
    root.append(box);
    box.querySelector('button').onclick = () => box.close();
    box.showModal();
  }
}

function listing() {
  const isAuction = page === auction;
  const categories = isAuction ? states : page === disclosure ? DisclosureType : {};
  const options = (obj) =>
    Object.entries(obj)
      .map(([value, label]) => `<option value="${esc(value)}">${esc(label)}</option>`)
      .join('');
  const filters = isAuction
    ? `<select id="region" aria-label="지역"><option value="">지역 전체</option>${options(Region)}</select><select id="type" aria-label="부동산 유형"><option value="">유형 전체</option>${options(types)}</select>`
    : '';
  const modes = isAuction
    ? `<div class="modes" role="group" aria-label="보기 방식"><button data-mode="cards" aria-label="카드형">카드형</button><button data-mode="rows" aria-label="목록형">목록형</button></div>`
    : '';
  root.innerHTML = `${
    Object.keys(categories).length
      ? `<div class="tabs" role="group" aria-label="분류">${Object.entries({ all: '전체', ...categories })
          .map(([v, t]) => `<button data-value="${v}">${esc(t)}</button>`)
          .join('')}</div>`
      : ''
  }
    <div class="filters">${filters}<input type="search" id="keyword" placeholder="${isAuction ? '지역 또는 건물명' : '제목 또는 내용'} 검색" aria-label="검색어" maxlength="100">${modes}</div>
    <div class="total"><output id="count"></output></div><div class="${isAuction ? 'results' : 'board-list'}"></div>
    <div class="field-empty empty" hidden>조건에 맞는 항목이 없습니다.<button>검색 조건 지우기</button></div><nav class="paging" aria-label="페이지"></nav>`;
  const results = $('.results, .board-list');
  const query = $('#keyword');
  query.value = params.get('q') || '';
  const fields = ['region', 'type'].filter((key) => $('#' + key));
  fields.forEach((key) => {
    $('#' + key).value = params.get(key) || '';
  });
  const compact = (value) => value.toLowerCase().replace(/\s/g, '');
  function paint() {
    const category = params.get('category') || 'all';
    const mode = params.get('mode') === 'rows' ? 'rows' : 'cards';
    for (const btn of document.querySelectorAll('.tabs button'))
      btn.setAttribute('aria-pressed', btn.dataset.value === category);
    for (const btn of document.querySelectorAll('.modes button'))
      btn.setAttribute('aria-pressed', btn.dataset.mode === mode);
    results.classList.toggle('rows', mode === 'rows');
    const needle = compact(query.value);
    const region = params.get('region');
    const type = params.get('type');
    const rows = visible(page).filter((row) => {
      if (Object.hasOwn(categories, category) && category !== (isAuction ? row.status : row.type)) return false;
      if (isAuction && ((region && region !== row.region) || (type && type !== row.category))) return false;
      if (!needle) return true;
      const extra = isAuction ? `${Region[row.region]} ${types[row.category] || ''}` : row.contents;
      return compact(`${row.title} ${extra}`).includes(needle);
    });
    const per = isAuction ? 12 : 10;
    const pages = Math.ceil(rows.length / per);
    const num = Math.max(1, Math.min(pages, parseInt(params.get('n'), 10) || 1));
    const shown = rows.slice((num - 1) * per, num * per);
    $('#count').textContent = `전체 ${rows.length}건`;
    $('.empty').hidden = !!rows.length;
    results.innerHTML = isAuction ? cards(shown) : lines(page, shown);
    $('.paging').innerHTML =
      pages > 1
        ? Array.from({ length: pages }, (_, i) => `<button ${selected(i + 1, num)}>${i + 1}</button>`).join('')
        : '';
    history.replaceState(null, '', '?' + params.toString().replaceAll('%2F', '/'));
  }
  function set(key, value) {
    if (value) params.set(key, value);
    else params.delete(key);
    if (key !== 'n' && key !== 'mode') params.delete('n');
    paint();
  }
  fields.forEach((key) => ($('#' + key).onchange = (e) => set(key, e.target.value)));
  query.oninput = () => set('q', query.value);
  document.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => set('category', b.dataset.value)));
  document.querySelectorAll('.modes button').forEach((b) => (b.onclick = () => set('mode', b.dataset.mode)));
  $('.paging').onclick = (e) => {
    if (e.target.tagName === 'BUTTON') {
      set('n', e.target.textContent);
      root.scrollIntoView();
    }
  };
  $('.empty button').onclick = () => {
    fields.forEach((k) => {
      $('#' + k).value = '';
      params.delete(k);
    });
    params.delete('category');
    query.value = '';
    set('q', '');
    query.focus();
  };
  paint();
}

function article() {
  const post = visible(page).find((item) => item.id === +detail[2]);
  if (!post) return miss();
  const back = new URLSearchParams(params);
  back.set('view', page);
  const info =
    page === auction
      ? [states[post.status], Region[post.region], types[post.category]]
      : [DisclosureType[post.type]];
  root.innerHTML = `<article class="article"><div class="article-info">${info.filter(Boolean).map(esc).join(' · ')}<span>${postDate(post)}</span></div><h2>${esc(post.title)}</h2>
   ${image(post.image) ? `<img src="${image(post.image)}" alt="${esc(post.title)}">` : ''}<p>${esc(post.contents)}</p>
   ${(post.files || [])
     .filter((f) => attachment(f.url))
     .map((f) => `<a class="file" href="${attachment(f.url)}" download="${esc(f.name)}">↓ ${esc(f.name)}</a>`)
     .join('')}
   ${link(post.link) ? `<a class="file" href="${esc(post.link)}">관련 페이지 ${arrow}</a>` : ''}
   <a class="index-return" href="?${esc(back.toString().replaceAll('%2F', '/'))}">← 목록으로</a></article>`;
}
function policy() {
  const versions = data.terms
    .filter((t) => t.type === terms[page] && t.visible && t.applies <= today())
    .sort((a, b) => b.applies.localeCompare(a.applies) || b.id - a.id);
  if (!versions.length) return miss();
  root.innerHTML = `<article class="article"><label>시행일 <select aria-label="시행일">${versions.map((item, i) => `<option value="${i}">${date(item.applies)}</option>`).join('')}</select></label><p></p><section></section></article>`;
  const select = $('.article select');
  function show() {
    const item = versions[select.selectedIndex];
    $('.article p').textContent = item.contents;
    $('.article section').innerHTML =
      esc(item.memo) +
      (image(item.comparison)
        ? `<details><summary>신구대비표</summary><img src="${image(item.comparison)}" alt="신구대비표"></details>`
        : '');
  }
  select.onchange = show;
  show();
}
if (!view) home();
else if (!name) miss();
else {
  heading();
  const context = { root, view, params, data, esc };
  if (Object.hasOwn(publications, page)) {
    if (detail) article();
    else listing();
  } else if (Object.hasOwn(terms, page)) policy();
  else if (page.startsWith('customer-support/') || page === 'biz-guide/value-plus') support(context);
  else guide(context);
}
addEventListener('storage', (event) => {
  if (event.key === demoStore.key && !root.querySelector('textarea')) location.reload();
});
addEventListener('pageshow', (event) => {
  if (event.persisted && demoStore.read()?.revision !== data.revision) location.reload();
});
