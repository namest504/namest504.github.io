const ALL = 'all';
const KINDS = ['순정', '애프터', '중고'];
const CONDITIONS = ['신품', '재생품'];

const TABS = {
  partner: {
    home: '홈',
    requests: '입찰 요청',
    bids: '입찰 내역',
    orders: '주문·배송',
    claims: '취소·반품·교환',
    settlement: '정산',
    reviews: '구매자 리뷰',
  },
  admin: { orders: '주문', requests: '요청·입찰', payments: '결제·환불·정산', logs: '처리 기록' },
};

// Screens reached from another menu item keep that item highlighted.
const PARENT_TAB = { claims: 'orders', reviews: 'home' };
// Everything that belongs to one list and must not follow the visitor to another.
const CLEAR = { id: '', q: '', state: '', kind: '', from: '', to: '' };

const SALE_STAGES = ['paid', 'shipping', 'delivered', 'confirmed'];
const CLAIM_STAGES = ['canceled', 'returnRequested', 'returned', 'refunded', 'exchangeRequested', 'exchanging'];
const TODO_STAGES = ['paid', 'returnRequested', 'returned', 'exchangeRequested', 'exchanging'];

// Every stage change this slice can make. `from` is re-checked right before saving.
const ACTIONS = {
  ship: { from: 'paid', to: 'shipping', label: '발송 처리', tracking: true, done: '발송 처리했습니다.' },
  cancel: {
    from: 'paid',
    to: 'canceled',
    label: '판매 취소',
    minor: true,
    reason: '판매처 재고 없음',
    ask: '재고 없음으로 이 주문을 취소할까요? 결제도 함께 취소됩니다.',
    done: '주문을 취소했습니다.',
  },
  deliver: { from: 'shipping', to: 'delivered', label: '배송 완료 처리', done: '배송 완료로 바꿨습니다.' },
  receive: { from: 'returnRequested', to: 'returned', label: '반품 입고 확인', done: '반품 입고를 확인했습니다.' },
  refund: {
    from: 'returned',
    to: 'refunded',
    label: '환불 처리',
    ask: '이 주문을 환불할까요?',
    amount: true,
    done: '환불 처리했습니다.',
  },
  accept: { from: 'exchangeRequested', to: 'exchanging', label: '교환 접수', done: '교환을 접수했습니다.' },
  reship: {
    from: 'exchanging',
    to: 'shipping',
    label: '교환품 발송',
    tracking: true,
    done: '교환품을 발송 처리했습니다.',
  },
  settle: {
    from: 'confirmed',
    label: '정산 처리',
    ask: '판매처에게 이 금액을 정산할까요?',
    amount: true,
    done: '정산 처리했습니다.',
  },
};
const ROLE_ACTIONS = {
  partner: ['ship', 'cancel', 'deliver', 'receive', 'refund', 'accept', 'reship'],
  admin: ['refund', 'settle'],
};

let ctx;
let view;
let draft = null;

export function render(next) {
  ctx = next;
  openLinkedOrder();
  const focus = rememberFocus();
  view = document.createElement('div');
  view.className = 'ops';
  view.innerHTML = pageHTML();
  view.addEventListener('click', onClick);
  view.addEventListener('input', onInput);
  view.addEventListener('change', onChange);
  view.addEventListener('submit', onSubmit);
  ctx.root.replaceChildren(view);
  const tabs = view.querySelector('.ops-tabs');
  const active = tabs.querySelector('[aria-current]');
  tabs.scrollLeft = active.offsetLeft - (tabs.clientWidth - active.offsetWidth) / 2;
  restoreFocus(focus);
}

/* ---------- state ---------- */

const param = (key) => ctx.params.get(key) || '';

function currentTab() {
  const tabs = TABS[ctx.page];
  if (Object.hasOwn(tabs, param('tab'))) return param('tab');
  // A bare ?id=R-1042 link opens that request, not the seller home.
  return ctx.page === 'partner' && param('id') ? 'requests' : Object.keys(tabs)[0];
}

function currentSeller() {
  return ctx.sellerNames.includes(param('seller')) ? param('seller') : ALL;
}

function setParam(key, value) {
  if (value) ctx.params.set(key, value);
  else ctx.params.delete(key);
  const query = ctx.params.toString();
  history.replaceState(history.state, '', location.pathname + (query ? `?${query}` : ''));
}

// Other pages link with ?order=P-1042; open that order in the tab its stage belongs to.
function openLinkedOrder() {
  const id = param('order');
  if (!id) return;
  setParam('order', '');
  setParam('tab', ctx.page === 'partner' && CLAIM_STAGES.includes(orderOf(id)?.stage) ? 'claims' : 'orders');
  setParam('id', id);
}

function link(over) {
  const next = {};
  for (const [key, value] of Object.entries({ ...Object.fromEntries(ctx.params), ...over }))
    if (value) next[key] = value;
  return ctx.esc(ctx.url(ctx.page, next));
}

const href = (page, values) => ctx.esc(ctx.url(page, values));
const chatLink = (requestId, seller) => href('chat', { id: requestId, seller, role: 'partner' });
const orderLink = (o) => link({ ...CLEAR, tab: CLAIM_STAGES.includes(o.stage) ? 'claims' : 'orders', id: o.id });

/* ---------- lookups ---------- */

const partOf = (id) => ctx.parts.find((p) => p.id === id) || { id, name: '부품', code: '', price: 0 };
const orderOf = (id) => ctx.data.orders.find((o) => o.id === id);
const requestOf = (id) => ctx.data.requests.find((r) => r.id === id);
const orderForRequest = (r) => (r.orderId ? orderOf(r.orderId) : undefined);
const quoteTotal = (q, qty) => q.price * qty + q.shipping;
const stageName = (stage) => ctx.stageText[stage] || stage;
const gradeText = (q) => (q.brand === q.condition ? q.brand : `${q.brand} · ${q.condition}`);

// Orders take their kind from the request they came from.
function kindFor(item) {
  const request = item.requestId ? requestOf(item.requestId) : item;
  return request ? ctx.kindOf(request) : '';
}

function itemTitle(item) {
  const kind = kindFor(item);
  return `${kind ? `[${kind}] ` : ''}${partOf(item.part).name} ${item.qty}개`;
}

const sum = (orders) => orders.reduce((total, o) => total + ctx.orderTotal(o), 0);

function vehicleText(id) {
  const v = ctx.vehicles.find((item) => item.id === id);
  return v ? [v.name, v.year, v.trim].filter(Boolean).join(' ') : '차량 정보 없음';
}

function destinationText(value) {
  const shop = ctx.shops.find((s) => s.id === value || s.name === value);
  return shop ? `${shop.name} (${shop.area})` : value;
}

function newestFirst(items) {
  const number = (item) => Number(item.id.replace(/\D/g, '')) || 0;
  return [...items].sort((a, b) => b.created.localeCompare(a.created) || number(b) - number(a));
}

function payState(o) {
  if (o.stage === 'canceled') return '결제 취소';
  if (o.stage === 'refunded') return '환불 완료';
  if (o.stage === 'returned') return '환불 대기';
  if (o.stage === 'confirmed') return o.settled ? '정산 완료' : '정산 대기';
  return '결제 완료';
}

function bidState(r, q) {
  if (!r.orderId) return '검토 중';
  return orderForRequest(r)?.quoteId === q.id ? '선택됨' : '선택되지 않음';
}

function requestState(r) {
  if (r.orderId) return '주문됨';
  return r.quotes.length ? '입찰 중' : '견적 없음';
}

function lowest(r) {
  return r.quotes.length ? ctx.won(Math.min(...r.quotes.map((q) => quoteTotal(q, r.qty)))) : '-';
}

function matches(...values) {
  const text = values.join(' ').toLowerCase();
  return param('q')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}

const itemWords = (item) => [item.id, itemTitle(item), partOf(item.part).code, vehicleText(item.vehicle)];
const orderMatches = (o) =>
  matches(...itemWords(o), o.requestId, o.seller, destinationText(o.destination), o.tracking);
const requestMatches = (r) => matches(...itemWords(r), ...r.quotes.map((q) => q.seller));
const inKind = (item) => !param('kind') || kindFor(item) === param('kind');

function inPeriod(o) {
  const day = o.created.slice(0, 10).replaceAll('.', '-');
  return (!param('from') || day >= param('from')) && (!param('to') || day <= param('to'));
}

/* ---------- shared markup ---------- */

function badge(text, tone = '') {
  return `<span class="badge ops-badge${tone ? ` is-${tone}` : ''}">${ctx.esc(text)}</span>`;
}

function stageBadge(o) {
  const tone = TODO_STAGES.includes(o.stage)
    ? 'todo'
    : ['canceled', 'refunded'].includes(o.stage)
      ? 'closed'
      : o.stage === 'shipping'
        ? 'moving'
        : '';
  return badge(stageName(o.stage), tone);
}

function payBadge(o) {
  const state = payState(o);
  return badge(
    state,
    state.endsWith('대기') ? 'todo' : ['결제 취소', '환불 완료'].includes(state) ? 'closed' : '',
  );
}

function bidBadge(state) {
  return badge(state, { '검토 중': 'todo', '선택되지 않음': 'closed' }[state]);
}

function itemCell(item, target) {
  const { esc } = ctx;
  return `<a class="ops-item" href="${target}">
    <img src="${esc(ctx.partImage(item.part))}" alt="" width="52" height="52" loading="lazy">
    <span><strong>${esc(itemTitle(item))}</strong><small>${esc(item.id)} · ${esc(vehicleText(item.vehicle))}</small></span>
  </a>`;
}

// One photo row of a seller list. `price` is [label, text].
function row(item, target, { note = '', rows, badges = '', price, actions = '', request = false }) {
  const { esc } = ctx;
  return `<li class="ops-row${request ? ' open-request' : ''}">
    <a class="ops-row-item" href="${target}">
      <img src="${esc(ctx.partImage(item.part))}" alt="" width="88" height="88" loading="lazy">
      <span><strong>${esc(itemTitle(item))}</strong><small>${esc(vehicleText(item.vehicle))}</small>${note ? `<small>${esc(note)}</small>` : ''}<small>${esc(item.id)}</small></span>
    </a>
    ${facts(rows, 'ops-row-facts')}
    <div class="ops-row-side">
      <div>${badges ? `<p class="ops-badges">${badges}</p>` : ''}<p class="ops-price"><span>${price[0]}</span> <strong>${price[1]}</strong></p></div>
      ${actions ? `<div class="ops-row-actions">${actions}</div>` : ''}
    </div>
  </li>`;
}

const rowList = (items) => `<ul class="ops-rows">${items.join('')}</ul>`;

function requestRow(r) {
  const own = bidOf(r);
  const target = link({ ...(currentTab() === 'home' ? CLEAR : {}), tab: 'requests', id: r.id });
  return row(r, target, {
    request: true,
    note: r.note === '없음' ? '' : r.note,
    rows: [
      ['요청일', ctx.esc(r.created)],
      ['원하는 상태', ctx.esc(r.condition)],
      ['총 입찰', `${r.quotes.length}건`],
      ['내 입찰', own ? ctx.won(quoteTotal(own, r.qty)) : ''],
    ],
    badges: own ? badge('입찰함') : '',
    price: ['최저 총액', r.quotes.length ? lowest(r) : '입찰 없음'],
    actions: `<a class="btn ${own ? 'secondary' : 'primary'} ops-small" href="${target}">${own ? '입찰 수정' : '입찰하기'}<span class="ops-sr"> ${ctx.esc(r.id)}</span></a>`,
  });
}

// Roles are explicit because the phone layout changes the table's display values.
function table(caption, columns, rows) {
  const { esc } = ctx;
  return `<table class="ops-table" role="table">
    <caption class="ops-sr">${esc(caption)}</caption>
    <thead role="rowgroup"><tr role="row">${columns.map((c) => `<th role="columnheader" scope="col">${esc(c)}</th>`).join('')}</tr></thead>
    <tbody role="rowgroup">${rows.map((cells) => `<tr role="row">${cells.map((cell, i) => `<td role="cell" data-label="${esc(columns[i])}">${cell}</td>`).join('')}</tr>`).join('')}</tbody>
  </table>`;
}

function listResult(all, shown, noun, build) {
  if (!all.length) {
    const action =
      ctx.page === 'partner' && currentTab() !== 'requests'
        ? `<a class="btn secondary" href="${link({ ...CLEAR, tab: 'requests' })}">입찰 요청 보기</a>`
        : `<a class="btn secondary" href="${href('request', {})}">부품 견적 요청하기</a>`;
    return `<div class="empty"><p>${noun} 내역이 없습니다.</p>${action}</div>`;
  }
  if (!shown.length) {
    return `<div class="empty"><p>조건에 맞는 ${noun} 내역이 없습니다.</p><button class="btn secondary" type="button" data-reset>조건 지우기</button></div>`;
  }
  return `<p class="ops-result" role="status">총 <strong>${shown.length}</strong>건</p>${build(shown)}`;
}

function kindChips() {
  const chip = (value, label) =>
    `<button type="button" data-kind="${value}" aria-pressed="${param('kind') === value}">${label}</button>`;
  return `<div class="ops-chips" role="group" aria-label="부품 구분">${chip('', '전체')}${KINDS.map((kind) => chip(kind, kind)).join('')}</div>`;
}

function dateFields() {
  const field = (key, label) =>
    `<label class="field"><span>${label}</span><input id="ops-${key}" type="date" data-filter="${key}" value="${ctx.esc(param(key))}"></label>`;
  return `<div class="ops-dates">${field('from', '시작일')}${field('to', '종료일')}</div>`;
}

function filters(placeholder, options, { kinds = false, dates = false } = {}) {
  const { esc } = ctx;
  const state = param('state');
  return `${kinds ? kindChips() : ''}<div class="ops-filters" role="search">
    <label class="field"><span>검색</span><input id="ops-q" type="search" data-filter="q" value="${esc(param('q'))}" placeholder="${esc(placeholder)}" autocomplete="off"></label>
    ${
      options
        ? `<label class="field"><span>상태</span><select id="ops-state" data-filter="state">
      <option value="">전체</option>
      ${options.map(([value, label, count]) => `<option value="${esc(value)}"${value === state ? ' selected' : ''}>${esc(label)} (${count})</option>`).join('')}
    </select></label>`
        : ''
    }
    ${dates ? dateFields() : ''}
  </div>`;
}

function stageOptions(orders, stages) {
  const count = (list) => orders.filter((o) => list.includes(o.stage)).length;
  return [
    ['todo', '처리 필요', count(stages.filter((s) => TODO_STAGES.includes(s)))],
    ...stages.map((stage) => [stage, stageName(stage), count([stage])]),
  ];
}

const inStage = (o) =>
  !param('state') || (param('state') === 'todo' ? TODO_STAGES.includes(o.stage) : o.stage === param('state'));

function countOptions(items, labelOf, labels) {
  return labels.map((label) => [label, label, items.filter((item) => labelOf(item) === label).length]);
}

function availableActions(o) {
  return ROLE_ACTIONS[ctx.page].filter((key) => ACTIONS[key].from === o.stage && !(key === 'settle' && o.settled));
}

function actionButtons(o, compact) {
  return availableActions(o)
    .filter((key) => !compact || !ACTIONS[key].minor)
    .map(
      (key) =>
        `<button class="btn ${ACTIONS[key].minor ? 'secondary' : 'primary'}${compact ? ' ops-small' : ''}" type="button" data-act="${key}" data-id="${ctx.esc(o.id)}">${ACTIONS[key].label}<span class="ops-sr"> ${ctx.esc(o.id)}</span></button>`,
    )
    .join('');
}

function facts(rows, className = 'ops-facts') {
  return `<dl class="${className}">${rows
    .filter((row) => row[1] !== '' && row[1] != null)
    .map(([label, value]) => `<div><dt>${ctx.esc(label)}</dt><dd>${value}</dd></div>`)
    .join('')}</dl>`;
}

function vehicleFact(id) {
  const plate = ctx.plate(id);
  return `${ctx.esc(vehicleText(id))}${plate ? ` <span class="rpm-plate">${ctx.esc(plate)}</span>` : ''}`;
}

function missing(noun) {
  return `<div class="empty"><h2>${noun} 찾을 수 없습니다</h2><p>번호가 바뀌었거나 데이터가 초기화되었습니다.</p><a class="btn secondary" href="${link({ tab: currentTab(), id: '' })}">목록으로</a></div>`;
}

/* ---------- page ---------- */

const isRequestTab = (tab) => tab === 'requests' || tab === 'bids';

function heading(tab) {
  if (param('id')) return isRequestTab(tab) ? '요청 상세' : '주문 상세';
  if (ctx.page === 'admin') return '운영 관리';
  if (tab === 'home') return currentSeller() === ALL ? '판매처 홈' : currentSeller();
  return TABS.partner[tab];
}

function backButton(tab) {
  const [target, label] = param('id')
    ? [link({ tab, id: '' }), '목록으로']
    : tab === 'reviews'
      ? [link({ ...CLEAR, tab: '' }), '홈으로']
      : [];
  return target
    ? `<a class="ops-back" href="${target}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></a>`
    : '';
}

const countTag = (count) =>
  count ? `<span class="ops-count"><span class="ops-sr">처리할 건 </span>${count}</span>` : '';

function pageHTML() {
  const { esc } = ctx;
  const tab = currentTab();
  const counts = tabCounts();
  if (ctx.page === 'partner') counts.orders += counts.claims;
  const activeTab = PARENT_TAB[tab] || tab;
  const seller = currentSeller();
  const picker =
    ctx.page === 'partner'
      ? `<label class="field ops-seller"><span>판매처</span><select id="ops-seller" data-seller>
      <option value="">전체 판매처</option>
      ${ctx.sellerNames
        .map((name) => `<option${name === seller ? ' selected' : ''}>${esc(name)}</option>`)
        .join('')}
    </select></label>`
      : '';
  return `<nav class="ops-tabs" aria-label="${ctx.page === 'partner' ? '판매처' : '운영 관리'} 메뉴">
      ${Object.entries(TABS[ctx.page])
        .filter(([key]) => !PARENT_TAB[key])
        .map(
          ([key, label]) =>
            `<a href="${link({ ...CLEAR, tab: key === 'home' ? '' : key })}"${key === activeTab ? ` aria-current="${key === tab ? 'page' : 'true'}"` : ''}>${label}${countTag(counts[key])}</a>`,
        )
        .join('')}
    </nav>
    <header class="ops-head"><div class="ops-heading">${backButton(tab)}<h1 class="page-title">${esc(heading(tab))}</h1></div>${picker}</header>
    <section class="ops-body">${param('id') ? detailHTML(tab) : listPage(tab)}</section>`;
}

function sellerOrders() {
  const seller = currentSeller();
  return newestFirst(ctx.data.orders.filter((o) => seller === ALL || o.seller === seller));
}

function tabCounts() {
  if (ctx.page === 'admin')
    return { payments: ctx.data.orders.filter((o) => payState(o).endsWith('대기')).length };
  const orders = sellerOrders();
  return {
    requests: ctx.data.requests.filter((r) => !r.orderId && !bidOf(r)).length,
    orders: orders.filter((o) => o.stage === 'paid').length,
    claims: orders.filter((o) => o.stage !== 'paid' && TODO_STAGES.includes(o.stage)).length,
  };
}

const bidder = () => (currentSeller() === ALL ? ctx.primarySeller : currentSeller());
const bidOf = (r) => r.quotes.find((q) => q.seller === bidder());
const bidLabel = (r) => (bidOf(r) ? '제출함' : '미제출');

function detailHTML(tab) {
  const id = param('id');
  if (isRequestTab(tab)) {
    const r = requestOf(id);
    if (!r) return missing('견적 요청을');
    return ctx.page === 'admin' ? adminRequest(r) : partnerRequest(r);
  }
  const o = orderOf(id);
  return o ? orderDetail(o) : missing('주문을');
}

function listPage(tab) {
  return `${LISTS[ctx.page][tab].head()}<div data-list>${LISTS[ctx.page][tab].list()}</div>`;
}

const openRequests = () => newestFirst(ctx.data.requests.filter((r) => !r.orderId));

function sentBids() {
  const seller = currentSeller();
  return newestFirst(ctx.data.requests).flatMap((r) =>
    r.quotes.filter((q) => seller === ALL || q.seller === seller).map((q) => ({ r, q })),
  );
}

const ordersIn = (stages) => sellerOrders().filter((o) => stages.includes(o.stage));
const settlementOrders = () => ordersIn(['confirmed']);
const ORDER_SEARCH = '주문번호, 부품, 차량, 판매처';
const PAY_STATES = ['결제 완료', '환불 대기', '환불 완료', '결제 취소', '정산 대기', '정산 완료'];

const LISTS = {
  partner: {
    home: { head: () => '', list: homeHTML },
    requests: {
      head: () => {
        const count = (label) => openRequests().filter((r) => bidLabel(r) === label).length;
        return `${filters(
          '부품, 차량, 요청번호',
          [
            ['미제출', '입찰 전', count('미제출')],
            ['제출함', '입찰함', count('제출함')],
          ],
          { kinds: true },
        )}${currentSeller() === ALL ? `<p class="ops-help muted">입찰 여부는 ${ctx.esc(bidder())} 기준입니다.</p>` : ''}`;
      },
      list: () => {
        const all = openRequests();
        const shown = all.filter(
          (r) => inKind(r) && requestMatches(r) && (!param('state') || bidLabel(r) === param('state')),
        );
        return listResult(all, shown, '입찰 요청', (items) => rowList(items.map(requestRow)));
      },
    },
    bids: {
      head: () =>
        filters(
          '부품, 차량, 요청번호, 판매처',
          countOptions(sentBids(), ({ r, q }) => bidState(r, q), ['검토 중', '선택됨', '선택되지 않음']),
          { kinds: true },
        ),
      list: () => {
        const all = sentBids();
        const shown = all.filter(
          ({ r, q }) =>
            inKind(r) &&
            matches(...itemWords(r), q.seller) &&
            (!param('state') || bidState(r, q) === param('state')),
        );
        return listResult(all, shown, '입찰', (items) =>
          rowList(
            items.map(({ r, q }) =>
              row(r, bidTarget(r, q), {
                note: gradeText(q),
                rows: [
                  ['판매처', ctx.esc(q.seller)],
                  ['부품 단가', ctx.won(q.price)],
                  ['배송비', ctx.won(q.shipping)],
                  ['배송 기간', `${ctx.esc(q.days)}일`],
                ],
                badges: bidBadge(bidState(r, q)),
                price: ['총 제안 금액', ctx.won(quoteTotal(q, r.qty))],
                actions: `<a class="btn secondary ops-small" href="${chatLink(r.id, q.seller)}">채팅<span class="ops-sr"> ${ctx.esc(r.id)} ${ctx.esc(q.seller)}</span></a>`,
              }),
            ),
          ),
        );
      },
    },
    orders: orderList(SALE_STAGES, '주문'),
    claims: orderList(CLAIM_STAGES, '취소·반품·교환'),
    settlement: {
      head: () => {
        const orders = settlementOrders();
        return `${summary([
          ['정산 대기', sum(orders.filter((o) => !o.settled))],
          ['정산 완료', sum(orders.filter((o) => o.settled))],
        ])}<p class="ops-help muted">구매확정된 주문만 정산합니다. 금액은 부품값과 배송비를 더한 값입니다. <a class="text-link" href="${href('admin', { tab: 'payments' })}">정산 처리하러 가기</a></p>
        ${filters('주문번호, 부품, 차량', countOptions(orders, payState, ['정산 대기', '정산 완료']), { dates: true })}`;
      },
      list: () => {
        const all = settlementOrders();
        return listResult(
          all,
          all.filter((o) => orderMatches(o) && inPeriod(o) && (!param('state') || payState(o) === param('state'))),
          '정산',
          (items) =>
            rowList(
              items.map((o) =>
                row(o, link({ id: o.id }), {
                  rows: [
                    ['판매처', ctx.esc(o.seller)],
                    ['주문일', ctx.esc(o.created)],
                    ['부품값', ctx.won(o.price * o.qty)],
                    ['배송비', ctx.won(o.shipping)],
                  ],
                  badges: payBadge(o),
                  price: ['정산 금액', ctx.won(ctx.orderTotal(o))],
                }),
              ),
            ),
        );
      },
    },
    reviews: {
      head: () => '',
      list: () => {
        const all = reviewedOrders();
        return listResult(
          all,
          all,
          '리뷰',
          (items) => `<div class="ops-deals is-list">${items.map(reviewCard).join('')}</div>`,
        );
      },
    },
  },
  admin: {
    orders: {
      head: () => filters(ORDER_SEARCH, stageOptions(ctx.data.orders, [...SALE_STAGES, ...CLAIM_STAGES])),
      list: () => {
        const all = newestFirst(ctx.data.orders);
        return listResult(
          all,
          all.filter((o) => orderMatches(o) && inStage(o)),
          '주문',
          (rows) =>
            table(
              '주문',
              ['주문', '판매처', '주문일', '결제 금액', '주문 상태', '결제·정산'],
              rows.map((o) => [
                itemCell(o, link({ id: o.id })),
                ctx.esc(o.seller),
                ctx.esc(o.created),
                `<strong>${ctx.won(ctx.orderTotal(o))}</strong>`,
                stageBadge(o),
                payBadge(o),
              ]),
            ),
        );
      },
    },
    requests: {
      head: () =>
        filters(
          '요청번호, 부품, 차량, 판매처',
          countOptions(ctx.data.requests, requestState, ['입찰 중', '견적 없음', '주문됨']),
        ),
      list: () => {
        const all = newestFirst(ctx.data.requests);
        return listResult(
          all,
          all.filter((r) => requestMatches(r) && (!param('state') || requestState(r) === param('state'))),
          '견적 요청',
          (rows) =>
            table(
              '견적 요청',
              ['요청 부품', '원하는 상태', '요청일', '받은 견적', '최저 총액', '상태', '주문'],
              rows.map((r) => [
                itemCell(r, link({ id: r.id })),
                ctx.esc(r.condition),
                ctx.esc(r.created),
                `${r.quotes.length}건`,
                lowest(r),
                badge(requestState(r), requestState(r) === '견적 없음' ? 'todo' : ''),
                r.orderId
                  ? `<a class="text-link" href="${href('admin', { tab: 'orders', id: r.orderId })}">${ctx.esc(r.orderId)}</a>`
                  : '-',
              ]),
            ),
        );
      },
    },
    payments: {
      head: () => {
        const { orders } = ctx.data;
        const by = (...states) => sum(orders.filter((o) => states.includes(payState(o))));
        return `${summary([
          ['전체 결제', sum(orders)],
          ['취소·환불', by('결제 취소', '환불 완료')],
          ['환불 대기', by('환불 대기')],
          ['정산 대기', by('정산 대기')],
          ['정산 완료', by('정산 완료')],
        ])}${filters(ORDER_SEARCH, countOptions(orders, payState, PAY_STATES))}`;
      },
      list: () => {
        const all = newestFirst(ctx.data.orders);
        return listResult(
          all,
          all.filter((o) => orderMatches(o) && (!param('state') || payState(o) === param('state'))),
          '결제',
          (rows) =>
            table(
              '결제·환불·정산',
              ['주문', '판매처', '결제 수단', '금액', '주문 상태', '결제·정산', '처리'],
              rows.map((o) => [
                itemCell(o, link({ id: o.id })),
                ctx.esc(o.seller),
                ctx.esc(o.method),
                `<strong>${ctx.won(ctx.orderTotal(o))}</strong>`,
                stageBadge(o),
                payBadge(o),
                actionButtons(o, true) || '-',
              ]),
            ),
        );
      },
    },
    logs: {
      head: () => filters('주문번호, 요청번호, 처리 내용'),
      list: () => {
        const all = orderedLogs();
        const shown = all.filter((log) => matches(log.message));
        return listResult(all, shown, '처리', logList);
      },
    },
  },
};

// Seller orders and claims share one menu item and switch with these links.
function orderSegments() {
  const tab = currentTab();
  const counts = tabCounts();
  return `<nav class="ops-segments" aria-label="주문 구분">${['orders', 'claims']
    .map(
      (key) =>
        `<a href="${link({ ...CLEAR, tab: key })}"${key === tab ? ' aria-current="page"' : ''}>${TABS.partner[key]}${countTag(counts[key])}</a>`,
    )
    .join('')}</nav>`;
}

function orderList(stages, noun) {
  return {
    head: () => orderSegments() + filters(ORDER_SEARCH, stageOptions(ordersIn(stages), stages)),
    list: () => {
      const all = ordersIn(stages);
      const claims = stages === CLAIM_STAGES;
      return listResult(
        all,
        all.filter((o) => orderMatches(o) && inStage(o)),
        noun,
        (items) =>
          rowList(
            items.map((o) =>
              row(o, link({ id: o.id }), {
                rows: [
                  ['판매처', ctx.esc(o.seller)],
                  ['주문일', ctx.esc(o.created)],
                  ['받는 곳', ctx.esc(destinationText(o.destination))],
                  claims ? ['사유', ctx.esc(o.reason)] : ['송장번호', ctx.esc(o.tracking)],
                ],
                badges: stageBadge(o),
                price: ['결제 금액', ctx.won(ctx.orderTotal(o))],
                actions: actionButtons(o, true),
              }),
            ),
          ),
      );
    },
  };
}

/* ---------- seller home ---------- */

const reviewedOrders = () => sellerOrders().filter((o) => o.review);

function bidTarget(r, q) {
  return bidState(r, q) === '선택됨'
    ? link({ ...CLEAR, tab: 'orders', id: r.orderId })
    : link({ tab: 'bids', id: r.id, seller: q.seller });
}

function dealCard(item, target, tag, rows) {
  const { esc } = ctx;
  return `<a class="ops-deal" href="${target}">
    <span class="ops-deal-top"><strong>${esc(itemTitle(item))}</strong>${tag}</span>
    <span class="ops-deal-sub">${esc(vehicleText(item.vehicle))}</span>
    ${facts(rows, 'ops-row-facts')}
  </a>`;
}

function reviewCard(o) {
  const stars = Number(o.review.stars);
  return `<a class="ops-deal" href="${orderLink(o)}">
    <span class="ops-deal-top"><strong>${ctx.esc(itemTitle(o))}</strong></span>
    <span class="ops-deal-text">${ctx.esc(o.review.text)}</span>
    ${facts(
      [
        [
          '별점',
          `<span class="ops-stars" role="img" aria-label="5점 중 ${stars}점">${'★'.repeat(stars)}<span>${'★'.repeat(5 - stars)}</span></span>`,
        ],
        ['판매처', ctx.esc(o.seller)],
        ['주문번호', ctx.esc(o.id)],
      ],
      'ops-row-facts',
    )}
  </a>`;
}

function homeSection(title, target, body) {
  return `<section class="ops-section"><header><h2>${title}</h2><a class="ops-more" href="${target}">전체보기<span class="ops-sr"> ${title}</span></a></header>${body}</section>`;
}

function homeHTML() {
  const { esc, won } = ctx;
  const orders = sellerOrders();
  const counts = tabCounts();
  const to = (tab, state = '') => link({ ...CLEAR, tab, state });
  const open = openRequests();
  // Requests nobody at this seller has answered come first; the sort keeps date order otherwise.
  const requests = [...open].sort((a, b) => Boolean(bidOf(a)) - Boolean(bidOf(b))).slice(0, 3);
  // With every seller selected one request can hold several bids, so show each request once.
  const bids = sentBids()
    .filter(({ r }, i, all) => all[i - 1]?.r !== r)
    .slice(0, 3);
  const reviews = reviewedOrders().slice(0, 3);
  const confirmed = orders.filter((o) => o.stage === 'confirmed').length;
  const empty = (text, action = '') => `<div class="ops-none"><p>${text}</p>${action}</div>`;
  const deals = (cards) => `<div class="ops-deals">${cards.join('')}</div>`;
  const todo = [
    ['입찰 전 요청', counts.requests, to('requests', '미제출')],
    ['발송 대기', counts.orders, to('orders', 'paid')],
    ['취소·반품·교환', counts.claims, to('claims', 'todo')],
    ['정산 대기', orders.filter((o) => payState(o) === '정산 대기').length, to('settlement', '정산 대기')],
  ];
  return `<div class="ops-home">
    <nav class="ops-todo" aria-label="처리할 일">${todo.map(([label, count, target]) => `<a href="${target}"><span>${label}</span><strong>${count}건</strong></a>`).join('')}</nav>
    ${homeSection(
      '입찰 요청',
      to('requests'),
      requests.length
        ? rowList(requests.map(requestRow))
        : empty(
            '지금 열려 있는 입찰 요청이 없습니다.',
            `<a class="text-link" href="${href('request', {})}">구매자 화면에서 요청하기</a>`,
          ),
    )}
    ${homeSection(
      '입찰 내역',
      to('bids'),
      bids.length
        ? deals(
            bids.map(({ r, q }) =>
              dealCard(r, bidTarget(r, q), bidBadge(bidState(r, q)), [
                ['판매처', esc(q.seller)],
                ['요청일', esc(r.created)],
                ['총 제안 금액', `<strong>${won(quoteTotal(q, r.qty))}</strong>`],
              ]),
            ),
          )
        : empty('아직 보낸 입찰이 없습니다.', `<a class="text-link" href="${to('requests')}">입찰 요청 보기</a>`),
    )}
    ${homeSection(
      '주문·배송 현황',
      to('orders'),
      orders.length
        ? deals(
            orders.slice(0, 3).map((o) =>
              dealCard(o, orderLink(o), stageBadge(o), [
                ['판매처', esc(o.seller)],
                ['주문일', esc(o.created)],
                ['총 결제 금액', `<strong>${won(ctx.orderTotal(o))}</strong>`],
              ]),
            ),
          )
        : empty('아직 들어온 주문이 없습니다.'),
    )}
    ${homeSection(
      '구매자 리뷰',
      to('reviews'),
      reviews.length
        ? deals(reviews.map(reviewCard))
        : empty(
            confirmed ? `아직 리뷰가 없습니다. 구매 확정된 주문은 ${confirmed}건입니다.` : '아직 리뷰가 없습니다.',
            confirmed ? `<a class="text-link" href="${to('orders', 'confirmed')}">구매 확정 주문 보기</a>` : '',
          ),
    )}
  </div>`;
}

function summary(items) {
  return `<dl class="ops-summary">${items.map(([label, value]) => `<div><dt>${label}</dt><dd>${ctx.won(value)}</dd></div>`).join('')}</dl>`;
}

/* ---------- logs ---------- */

function orderedLogs() {
  const { logs } = ctx.data;
  const digits = (log) => String(log.at).replace(/\D/g, '').slice(0, 12);
  const oldestFirst = logs.length > 1 && digits(logs[0]) < digits(logs[logs.length - 1]);
  return oldestFirst ? [...logs].reverse() : logs;
}

function when(at) {
  if (typeof at !== 'number' && !/^\d{4}-\d\d-\d\dT/.test(at)) return at;
  return new Date(at).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' });
}

function logList(logs) {
  const text = (message) =>
    ctx.esc(message).replace(/\b([PR])-\d+\b/g, (id, kind) => {
      const known = kind === 'P' ? orderOf(id) : requestOf(id);
      return known
        ? `<a class="text-link" href="${href('admin', { tab: kind === 'P' ? 'orders' : 'requests', id })}">${id}</a>`
        : id;
    });
  return `<ol class="ops-logs">${logs.map((log) => `<li><time>${ctx.esc(when(log.at))}</time><span>${text(log.message)}</span></li>`).join('')}</ol>`;
}

function logPanel(...ids) {
  const logs = orderedLogs().filter((log) => ids.some((id) => id && new RegExp(`${id}(?!\\d)`).test(log.message)));
  return logs.length ? `<section class="panel"><h2>처리 기록</h2>${logList(logs)}</section>` : '';
}

/* ---------- details ---------- */

function detailTitle(item, badges) {
  const { esc } = ctx;
  return `<div class="ops-title"><img src="${esc(ctx.partImage(item.part))}" alt="" width="88" height="88">
    <div><p class="muted">${esc(item.id)}</p><h2 tabindex="-1" data-title>${esc(itemTitle(item))}</h2><p class="ops-badges">${badges}</p></div></div>`;
}

function orderDetail(o) {
  const { esc, won } = ctx;
  const request = requestOf(o.requestId);
  const admin = ctx.page === 'admin';
  const buttons = actionButtons(o);
  const partnerNext = admin && !buttons && ROLE_ACTIONS.partner.some((key) => ACTIONS[key].from === o.stage);
  return `<div class="ops-detail">
      <div class="ops-main">
        <section class="panel">${detailTitle(o, stageBadge(o) + payBadge(o))}
          ${facts([
            ['차량', vehicleFact(o.vehicle)],
            ['부품 번호', esc(partOf(o.part).code)],
            ['판매처', esc(o.seller)],
            ['받는 곳', esc(destinationText(o.destination))],
            ['송장번호', esc(o.tracking)],
            [reasonLabel(o), esc(o.reason)],
            ['주문일', esc(o.created)],
            ['구매평', o.review ? `${esc(o.review.stars)}점 · ${esc(o.review.text)}` : ''],
          ])}
        </section>
        ${admin && request ? `<section class="panel"><h2>${esc(request.id)} 견적</h2>${bidTable(request)}</section>` : ''}
        ${logPanel(o.id)}
      </div>
      <aside class="ops-side">
        <section class="panel"><h2>처리</h2>
          <p>${esc(nextStep(o))}</p>
          ${buttons ? `<div class="actions">${buttons}</div>` : ''}
          ${!admin && request ? `<a class="btn secondary" href="${chatLink(request.id, o.seller)}">구매자와 채팅</a>` : ''}
          ${partnerNext ? `<a class="btn secondary" href="${href('partner', { tab: CLAIM_STAGES.includes(o.stage) ? 'claims' : 'orders', seller: o.seller, id: o.id })}">판매처 화면에서 처리</a>` : ''}
          ${!admin && o.stage === 'confirmed' && !o.settled ? `<a class="btn secondary" href="${href('admin', { tab: 'payments', id: o.id })}">관리자 화면에서 정산</a>` : ''}
        </section>
        <section class="panel"><h2>결제</h2>
          ${facts([
            ['부품값', `${won(o.price)} × ${esc(o.qty)}개`],
            ['배송비', won(o.shipping)],
            ['합계', `<strong>${won(ctx.orderTotal(o))}</strong>`],
            ['결제 수단', esc(o.method)],
            ['상태', esc(payState(o))],
          ])}
        </section>
        <p class="ops-links"><a class="text-link" href="${href('order', { id: o.id })}">구매자 주문 화면</a>${request ? `<a class="text-link" href="${href('quotes', { id: request.id })}">견적 비교 화면</a>` : ''}</p>
      </aside>
    </div>`;
}

function reasonLabel(o) {
  if (o.stage === 'canceled') return '취소 사유';
  if (['returnRequested', 'returned', 'refunded'].includes(o.stage)) return '반품 사유';
  return '교환 사유';
}

function nextStep(o) {
  const settled = o.settled ? '정산까지 끝났습니다.' : '구매확정됐습니다. 정산할 차례입니다.';
  return (
    {
      paid: '결제가 끝났습니다. 부품을 발송할 차례입니다.',
      shipping: '배송 중입니다. 도착하면 배송 완료로 바꿉니다.',
      delivered: '배송이 끝났습니다. 구매자의 구매확정을 기다립니다.',
      confirmed: settled,
      canceled: '취소된 주문입니다. 더 처리할 일이 없습니다.',
      returnRequested: '반품 요청이 들어왔습니다. 부품을 받으면 입고를 확인합니다.',
      returned: '반품된 부품을 받았습니다. 환불할 차례입니다.',
      refunded: '환불이 끝났습니다. 더 처리할 일이 없습니다.',
      exchangeRequested: '교환 요청이 들어왔습니다. 접수할 차례입니다.',
      exchanging: '교환을 접수했습니다. 새 부품을 발송할 차례입니다.',
    }[o.stage] || stageName(o.stage)
  );
}

function requestFacts(r) {
  const { esc } = ctx;
  return facts([
    ['차량', vehicleFact(r.vehicle)],
    ['부품 번호', esc(partOf(r.part).code)],
    ['규격', esc(partOf(r.part).spec || '')],
    ['원하는 상태', esc(r.condition)],
    ['요청 사항', esc(r.note)],
    ['요청일', esc(r.created)],
  ]);
}

function bidTable(r) {
  if (!r.quotes.length) return '<p class="muted">아직 받은 견적이 없습니다.</p>';
  const { esc, won } = ctx;
  const quotes = [...r.quotes].sort((a, b) => quoteTotal(a, r.qty) - quoteTotal(b, r.qty));
  return table(
    `${r.id} 견적`,
    ['판매처', '부품', '단가', '배송비', '총액', '배송 기간', '상태'],
    quotes.map((q) => {
      const state = bidState(r, q);
      return [
        `<strong>${esc(q.seller)}</strong>`,
        esc(gradeText(q)),
        won(q.price),
        won(q.shipping),
        `<strong>${won(quoteTotal(q, r.qty))}</strong>`,
        `${esc(q.days)}일`,
        bidBadge(state),
      ];
    }),
  );
}

function adminRequest(r) {
  const order = orderForRequest(r);
  return `<div class="ops-detail">
      <div class="ops-main">
        <section class="panel">${detailTitle(r, badge(requestState(r)))}${requestFacts(r)}</section>
        <section class="panel"><h2>받은 견적 ${r.quotes.length}건</h2>${bidTable(r)}</section>
        ${logPanel(r.id, r.orderId)}
      </div>
      <aside class="ops-side"><section class="panel"><h2>연결된 주문</h2>
        ${order ? `<p>${ctx.esc(order.id)} · ${ctx.esc(order.seller)}</p><p class="ops-badges">${stageBadge(order)}${payBadge(order)}</p><a class="btn" href="${href('admin', { tab: 'orders', id: order.id })}">주문 보기</a>` : '<p>아직 주문하지 않았습니다.</p>'}
        ${r.orderId ? '' : `<a class="btn secondary" href="${href('partner', { tab: 'requests', id: r.id })}">판매처 화면에서 입찰</a>`}
      </section>
      <p class="ops-links"><a class="text-link" href="${href('quotes', { id: r.id })}">견적 비교 화면</a></p></aside>
    </div>`;
}

function partnerRequest(r) {
  const order = orderForRequest(r);
  const seller = draft?.id === r.id && currentSeller() === ALL ? draft.seller : bidder();
  const own = r.quotes.find((q) => q.seller === seller);
  return `<div class="ops-detail">
      <div class="ops-main">
        <section class="panel">${detailTitle(r, badge(requestState(r)))}${requestFacts(r)}</section>
        ${logPanel(r.id)}
      </div>
      <aside class="ops-side">
        ${
          r.orderId
            ? `<section class="panel"><h2>마감된 요청</h2>
          <p>${order ? `${ctx.esc(order.seller)} 입찰로 주문됐습니다.` : '이미 주문된 요청입니다.'}</p>
          ${
            own
              ? facts([
                  ['판매처', ctx.esc(own.seller)],
                  ['입찰 총액', ctx.won(quoteTotal(own, r.qty))],
                  ['결과', ctx.esc(bidState(r, own))],
                ])
              : ''
          }
          ${order ? `<a class="btn" href="${link({ tab: 'orders', id: order.id, seller: order.seller })}">주문 보기</a>` : ''}
          ${own ? `<a class="btn secondary" href="${chatLink(r.id, seller)}">구매자와 채팅</a>` : ''}
        </section>`
            : `<section class="panel" data-bid>${bidForm(r, seller)}<a class="btn secondary" href="${chatLink(r.id, seller)}">구매자에게 문의</a></section>`
        }
        <p class="ops-links"><a class="text-link" href="${href('quotes', { id: r.id })}">견적 비교 화면</a></p>
      </aside>
    </div>`;
}

/* ---------- bid form ---------- */

function bidForm(r, seller) {
  const { esc, won } = ctx;
  const own = r.quotes.find((q) => q.seller === seller);
  const saved = draft && draft.id === r.id && draft.seller === seller ? draft.values : null;
  const kind = ctx.kindOf(r);
  const used = kind === '중고' || r.condition === '중고';
  const allowed = used ? ['중고'] : r.condition === '무관' ? CONDITIONS : [r.condition];
  const v = {
    price: partOf(r.part).price,
    shipping: 6000,
    days: 2,
    condition: allowed[0],
    brand: used ? '중고' : kind,
    ...own,
    ...saved,
  };
  // Bids saved under older labels keep their own value as a choice.
  const withSaved = (list, value) => (list.includes(value) ? list : [value, ...list]);
  const conditions = withSaved(allowed, v.condition);
  const brands = withSaved(used ? ['중고'] : ['순정', '애프터'], v.brand);
  const options = (list, value) =>
    list.map((item) => `<option${item === value ? ' selected' : ''}>${esc(item)}</option>`).join('');
  const others = r.quotes.filter((q) => q.seller !== seller);
  // A stored price that is not a multiple of 100 must stay valid in the form.
  const step = (value, size) => (Number(value) % size ? 1 : size);
  return `<h2>${own ? '입찰 수정' : '입찰하기'}</h2>
    <p class="muted">${others.length ? `다른 판매처 입찰 ${others.length}건, 가장 낮은 총액 ${won(Math.min(...others.map((q) => quoteTotal(q, r.qty))))}` : '아직 다른 판매처의 입찰이 없습니다.'}</p>
    <form class="ops-form" data-request="${esc(r.id)}">
      <label class="field"><span>판매처</span><select id="ops-bid-seller" name="seller">${options(ctx.sellerNames, seller)}</select></label>
      <label class="field"><span>부품 단가 (원)</span><input id="ops-bid-price" name="price" type="number" inputmode="numeric" min="1000" max="10000000" step="${step(v.price, 100)}" required value="${esc(v.price)}"></label>
      <label class="field"><span>배송비 (원)</span><input id="ops-bid-shipping" name="shipping" type="number" inputmode="numeric" min="0" max="500000" step="${step(v.shipping, 100)}" required value="${esc(v.shipping)}"></label>
      <label class="field"><span>배송 기간 (일)</span><input id="ops-bid-days" name="days" type="number" inputmode="numeric" min="1" max="30" step="1" required value="${esc(v.days)}"></label>
      <label class="field"><span>부품 상태</span><select id="ops-bid-condition" name="condition">${options(conditions, v.condition)}</select></label>
      <label class="field"><span>부품 구분</span><select id="ops-bid-brand" name="brand">${options(brands, v.brand)}</select></label>
      <p class="ops-total"><span>총액 (${esc(r.qty)}개 + 배송비)</span><output data-total>${won(quoteTotal({ price: Number(v.price), shipping: Number(v.shipping) }, r.qty))}</output></p>
      <div class="actions"><button class="btn primary" type="submit">${own ? '수정한 금액으로 입찰' : '입찰 보내기'}</button>
      ${own ? `<button class="btn secondary" type="button" data-withdraw="${esc(r.id)}" data-bidder="${esc(seller)}">입찰 취소</button>` : ''}</div>
    </form>`;
}

function newQuoteId() {
  const used = new Set(ctx.data.requests.flatMap((r) => r.quotes.map((q) => q.id)));
  let stamp = Date.now();
  while (used.has(`Q-${stamp.toString(36).toUpperCase()}`)) stamp += 1;
  return `Q-${stamp.toString(36).toUpperCase()}`;
}

function sellerRating(seller) {
  for (const r of ctx.data.requests) for (const q of r.quotes) if (q.seller === seller) return q.rating;
  return 4.9;
}

function submitBid(form) {
  const r = requestOf(form.dataset.request);
  if (!r || r.orderId) {
    ctx.notify('이미 마감된 요청이라 입찰할 수 없습니다.');
    render(ctx);
    return;
  }
  const values = Object.fromEntries(new FormData(form));
  const bid = {
    seller: values.seller,
    price: Number(values.price),
    shipping: Number(values.shipping),
    days: Number(values.days),
    condition: values.condition,
    brand: values.brand,
  };
  const own = r.quotes.find((q) => q.seller === bid.seller);
  if (own) Object.assign(own, bid);
  else r.quotes.push({ id: newQuoteId(), ...bid, rating: sellerRating(bid.seller) });
  draft = { id: r.id, seller: bid.seller, values: null };
  commit(
    `${r.id} ${bid.seller} 견적 ${own ? '수정' : '제출'} · ${ctx.won(quoteTotal(bid, r.qty))}`,
    own ? '입찰을 수정했습니다.' : '입찰을 보냈습니다.',
  );
}

async function withdrawBid(id, seller) {
  if (!(await ctx.ask(`${seller} 입찰을 취소할까요?`))) return;
  const r = requestOf(id);
  const index = r && !r.orderId ? r.quotes.findIndex((q) => q.seller === seller) : -1;
  if (index < 0) {
    ctx.notify('이미 마감되었거나 취소된 입찰입니다.');
    render(ctx);
    return;
  }
  r.quotes.splice(index, 1);
  draft = { id, seller, values: null };
  commit(`${id} ${seller} 견적 취소`, '입찰을 취소했습니다.');
}

/* ---------- order actions ---------- */

function newTracking() {
  const used = new Set(ctx.data.orders.map((o) => o.tracking));
  let number;
  do number = `RPM-${String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e8).padStart(8, '0')}`;
  while (used.has(number));
  return number;
}

async function runAction(key, id) {
  const action = ACTIONS[key];
  const before = orderOf(id);
  if (!before) return;
  if (action.ask) {
    const amount = action.amount ? `\n${before.seller} · ${ctx.won(ctx.orderTotal(before))}` : '';
    if (!(await ctx.ask(`${id} ${action.ask}${amount}`))) return;
  }
  // The page may have been re-rendered with newer data while the dialog was open.
  const o = orderOf(id);
  if (!o || !availableActions(o).includes(key)) {
    ctx.notify('주문 상태가 바뀌어 처리하지 않았습니다.');
    render(ctx);
    return;
  }
  if (key === 'settle') o.settled = true;
  else o.stage = action.to;
  if (action.tracking) o.tracking = newTracking();
  if (action.reason) o.reason = action.reason;
  commit(
    `${id} ${action.label}${action.tracking ? ` · 송장 ${o.tracking}` : ''}${action.amount ? ` · ${ctx.won(ctx.orderTotal(o))}` : ''}`,
    action.done,
  );
}

function commit(message, done) {
  if (!ctx.save(message)) {
    // The in-memory copy now differs from storage, so start again from what is stored.
    location.reload();
    return;
  }
  render(ctx);
  ctx.notify(done);
}

/* ---------- events ---------- */

function refreshList() {
  view.querySelector('[data-list]').innerHTML = LISTS[ctx.page][currentTab()].list();
}

function onClick(event) {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.act) runAction(button.dataset.act, button.dataset.id);
  else if (button.dataset.withdraw) withdrawBid(button.dataset.withdraw, button.dataset.bidder);
  else if ('kind' in button.dataset) {
    setParam('kind', button.dataset.kind);
    for (const chip of view.querySelectorAll('[data-kind]')) chip.setAttribute('aria-pressed', chip === button);
    refreshList();
  } else if ('reset' in button.dataset) {
    for (const key of ['q', 'state', 'kind', 'from', 'to']) setParam(key, '');
    render(ctx);
    view.querySelector('#ops-q').focus();
  }
}

function onInput(event) {
  const { target } = event;
  if (target.dataset.filter) {
    setParam(target.dataset.filter, target.value);
    refreshList();
    return;
  }
  const form = target.closest('.ops-form');
  if (!form || target.name === 'seller') return;
  const values = Object.fromEntries(new FormData(form));
  const { seller, ...rest } = values;
  draft = { id: form.dataset.request, seller, values: rest };
  const r = requestOf(form.dataset.request);
  form.querySelector('[data-total]').textContent = ctx.won(
    quoteTotal({ price: Number(values.price), shipping: Number(values.shipping) }, r.qty),
  );
}

function onChange(event) {
  const { target } = event;
  if ('seller' in target.dataset) {
    draft = null;
    setParam('seller', target.value);
    // An order that belongs to another seller should not stay open after switching.
    const open = param('id') && orderOf(param('id'));
    if (open && target.value && open.seller !== target.value) setParam('id', '');
    render(ctx);
    return;
  }
  const form = target.closest('.ops-form');
  if (form && target.name === 'seller') {
    draft = { id: form.dataset.request, seller: target.value, values: null };
    if (currentSeller() !== ALL) setParam('seller', target.value);
    render(ctx);
  }
}

function onSubmit(event) {
  event.preventDefault();
  if (event.target.matches('.ops-form')) submitBid(event.target);
}

function rememberFocus() {
  const active = document.activeElement;
  if (!view?.contains(active)) return null;
  let range = null;
  if (active.type === 'search') range = [active.selectionStart, active.selectionEnd];
  return { id: active.id, range };
}

function restoreFocus(focus) {
  if (!focus) return;
  const target =
    (focus.id && document.getElementById(focus.id)) ||
    view.querySelector('[data-title]') ||
    view.querySelector('[aria-current]');
  target?.focus({ preventScroll: true });
  if (focus.range && target?.type === 'search') target.setSelectionRange(...focus.range);
}
