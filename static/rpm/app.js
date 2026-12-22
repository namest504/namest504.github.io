const { page, feature } = document.body.dataset;
const root = document.querySelector('.rpm-main');
const key = 'portfolio:rpm:1';
const html = { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' };
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => html[c]);
const formatter = new Intl.NumberFormat('ko-KR');
const won = (n) => formatter.format(n) + '원';
const url = (route = '', query = {}) => {
  const q = new URLSearchParams(Object.entries(query).filter(([, v]) => v != null && v !== ''));
  return '/rpm/' + (route && route !== 'home' ? `${route}/` : '') + (q.size ? '?' + q : '');
};
const go = (route, query) => location.assign(url(route, query));
const partImage = (id) => `/rpm/images/${id}.webp`;
const parts = [
  [
    'disc',
    '브레이크 디스크',
    'BR-320',
    '브레이크',
    '전륜용 타공 디스크입니다. 한쪽 기준이며 좌우를 함께 교체하려면 2개를 선택하세요.',
    '전륜 · 320 mm',
    184000,
  ],
  [
    'lamp',
    'LED 헤드램프',
    'LT-204',
    '조명',
    '렌즈와 하우징이 포함된 헤드램프입니다. 견적 요청 시 장착 방향을 확인하세요.',
    '조수석 · LED',
    246000,
  ],
  [
    'wheel',
    '알로이 휠',
    'WH-180',
    '휠·서스펜션',
    '타이어가 포함되지 않은 휠 단품입니다. 장착 전 림 너비와 볼트 규격을 확인하세요.',
    '18인치 · 5홀',
    218000,
  ],
  [
    'mirror',
    '사이드미러',
    'MR-210',
    '외장',
    '전동 접이식 미러와 방향지시등이 포함된 조수석용 부품입니다.',
    '조수석 · 전동 접이식',
    126000,
  ],
  [
    'caliper',
    '브레이크 캘리퍼',
    'BR-416',
    '브레이크',
    '브레이크 패드와 디스크는 별도입니다. 차종과 디스크 규격에 따라 장착 여부가 달라집니다.',
    '전륜 · 4피스톤',
    234000,
  ],
  [
    'shock',
    '쇼크 업소버',
    'SP-102',
    '휠·서스펜션',
    '스프링과 상단 마운트가 포함된 전륜용 서스펜션입니다.',
    '전륜 · 스프링 포함',
    155000,
  ],
].map(([id, name, code, category, description, spec, price]) => ({
  id,
  name,
  code,
  category,
  description,
  spec,
  price,
  image: partImage(id),
}));
const vehicles = [
  ['v1', '쏘나타 DN8', 2022, '2.0 가솔린', '12가 3456', 'G4NM'],
  ['v2', '스포티지 NQ5', 2023, '1.6 터보', '34나 5678', 'G4FP'],
  ['v3', 'K5 DL3', 2021, '2.0 가솔린', '56다 7890', 'G4NM'],
  ['v4', '아반떼 CN7', 2024, '1.6 가솔린', '78라 9012', 'G4FM'],
  ['v5', '투싼 NX4', 2022, '1.6 하이브리드', '23마 4567', 'G4FT'],
  ['v6', '쏘렌토 MQ4', 2023, '2.2 디젤', '45바 6789', 'D4HE'],
].map(([id, name, year, trim, plate, engine]) => ({ id, name, year, trim, plate, engine }));
const plate = (id) => vehicles.find((vehicle) => vehicle.id === id).plate;
const kindOf = (request) => request.kind || (request.condition === '중고' ? '중고' : '순정');
const shops = [
  { id: 's1', name: '성수 정비소', area: '서울 성동구' },
  { id: 's2', name: '서쪽 모터스', area: '서울 강서구' },
  { id: 's3', name: '오토팩토리', area: '경기 성남시' },
  { id: 's4', name: '센트럴 정비', area: '인천 연수구' },
];
const stageText = {
  paid: '결제 완료',
  shipping: '배송 중',
  delivered: '배송 완료',
  confirmed: '구매 확정',
  canceled: '주문 취소',
  returnRequested: '반품 요청',
  returned: '반품 입고',
  refunded: '환불 완료',
  exchangeRequested: '교환 요청',
  exchanging: '교환 입고',
};
const orderTotal = (o) => o.price * o.qty + o.shipping;
const kst = (days = 0) => new Date(Date.now() + 9 * 3600000 - days * 86400000).toISOString();
const stamp = (days = 0) => kst(days).slice(0, 10).replaceAll('-', '.');
const timestamp = () => kst().slice(0, 16).replaceAll('-', '.').replace('T', ' ');
const primarySeller = '모터웍스';
const sellers = [
  ['오토라인', 1, 6000, 2, 4.9],
  ['로드파츠', 1.08, 0, 1, 4.8],
  ['서진부품', 0.94, 9000, 4, 4.7],
];
const sellerNames = [primarySeller, ...sellers.map(([name]) => name)];
function makeQuotes(request) {
  const base = parts.find((p) => p.id === request.part).price;
  const brand = kindOf(request);
  return sellers.map(([seller, factor, shipping, days, rating], i) => {
    const condition =
      brand === '중고' ? '중고' : request.condition === '무관' ? (i === 2 ? '재생품' : '신품') : request.condition;
    const rate = condition === '중고' ? 0.55 : condition === '재생품' ? 0.76 : brand === '애프터' ? 0.84 : 1;
    const price = Math.round((base * factor * rate) / 1000) * 1000;
    return { id: `Q-${crypto.randomUUID()}`, seller, price, shipping, days, brand, rating, condition };
  });
}
function initial() {
  const data = { garage: ['v1', 'v2'], vehicle: 'v1', requests: [], orders: [], logs: [], revision: 0 };
  // Stable demo IDs let a visitor open the same quote directly before the first edit.
  const examples = [
    ['disc'],
    ['wheel'],
    ['lamp', 'paid'],
    ['mirror', 'shipping'],
    ['shock', 'delivered'],
    ['disc', 'confirmed'],
    ['caliper', 'returnRequested'],
    ['mirror', 'refunded'],
    ['wheel', 'exchangeRequested'],
    ['lamp', 'confirmed'],
    ['mirror'],
  ];
  examples.forEach(([part, stage], i) => {
    const n = 1042 - i;
    const request = {
      id: `R-${n}`,
      part,
      vehicle: data.garage[i % 2],
      qty: i === 1 ? 2 : 1,
      kind: i === 1 ? '중고' : i === 10 ? '애프터' : '순정',
      condition: i === 1 ? '중고' : '신품',
      note: i === 0 ? '볼트·부속품 포함' : '없음',
      created: stamp(i),
      orderId: stage ? `P-${n}` : null,
    };
    request.quotes = i === 10 ? [] : makeQuotes(request).map((q, j) => ({ ...q, id: `Q-${i * 3 + j + 1}` }));
    if (i === 0) {
      request.messages = [
        {
          seller: '오토라인',
          from: 'buyer',
          at: `${request.created} 10:02`,
          text: '앞쪽 디스크 한 개 가격인가요? 볼트도 같이 오나요?',
        },
        {
          seller: '오토라인',
          from: 'partner',
          at: `${request.created} 10:05`,
          text: '네, 한쪽 기준이고 고정 볼트도 같이 보내드립니다.',
        },
      ];
    }
    if (stage) {
      const quote = request.quotes[0];
      if (i % 2 === 0) quote.seller = primarySeller;
      data.orders.push({
        id: request.orderId,
        requestId: request.id,
        quoteId: quote.id,
        vehicle: request.vehicle,
        part,
        qty: request.qty,
        seller: quote.seller,
        price: quote.price,
        shipping: quote.shipping,
        destination: shops[i % shops.length].name,
        method: i % 2 ? '계좌이체' : '카드 · 일시불',
        created: stamp(i),
        stage,
        tracking: stage === 'paid' ? '' : `DEMO-${n}`,
        reason: stage.startsWith('return') ? '규격 불일치' : stage.startsWith('exchange') ? '제품 손상' : '',
        review: null,
        settled: i === 9,
      });
    }
    data.requests.push(request);
  });
  return data;
}
const statusBox = document.querySelector('#rpm-toast');
let timer;
function notify(message) {
  statusBox.textContent = message;
  statusBox.showPopover();
  clearTimeout(timer);
  timer = setTimeout(() => statusBox.hidePopover(), 3200);
}
const dialog = document.querySelector('#rpm-ask');
function ask(message) {
  document.querySelector('#rpm-message').textContent = message;
  dialog.returnValue = 'no';
  dialog.showModal();
  return new Promise((resolve) =>
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'), { once: true }),
  );
}
const read = () => JSON.parse(localStorage.getItem(key));
let data = read() || initial();
function save(message) {
  const stored = read();
  if ((stored?.revision || 0) !== data.revision) {
    sessionStorage.setItem('rpm:notice', '다른 창에서 주문이 변경되어 새로 불러왔습니다.');
    location.reload();
    return false;
  }
  if (message) data.logs.unshift({ at: kst().slice(0, 16).replace('T', ' '), message });
  data.revision++;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    if (error.name !== 'QuotaExceededError') throw error;
    data = stored || initial();
    render();
    notify('저장 공간이 부족합니다. 브라우저의 저장 공간을 확인하세요.');
    return false;
  }
  updateVehicle();
  return true;
}
document.querySelector('#reset-rpm').onclick = async () => {
  if (!(await ask('차량, 견적, 주문을 처음 상태로 되돌릴까요?'))) return;
  localStorage.removeItem(key);
  go('');
};
const query = new URLSearchParams(location.search);
const partner = page === 'partner' || (page === 'chat' && query.get('role') === 'partner');
const role = partner ? 'partner' : page === 'admin' ? 'admin' : 'home';
const group =
  {
    part: 'parts',
    request: 'requests',
    quotes: 'requests',
    checkout: 'requests',
    payment: 'requests',
    order: 'orders',
    garage: 'my',
    help: 'my',
  }[page] || page;
document.body.dataset.role = role;
const logo = document.querySelector('.rpm-logo');
logo.href = url(role);
if (role !== 'home') {
  logo.querySelector('span').textContent = partner ? '파트너' : '관리자';
  logo.setAttribute('aria-label', `${logo.textContent} 홈`);
}
const chat = document.querySelector('.rpm-chat');
if (partner) chat.href = url('chat', { role });
if (page === 'chat') chat.setAttribute('aria-current', 'page');
for (const a of document.querySelectorAll('.rpm-header nav a')) {
  const preview = a.closest('.rpm-preview');
  if (a.pathname === url(preview ? role : group)) a.setAttribute('aria-current', 'page');
  else if (page === 'chat' && preview && a.pathname !== url('admin')) {
    a.href = url('chat', { id: query.get('id'), seller: query.get('seller'), role: partner ? '' : 'partner' });
  }
}
const module = await import(`./${feature}.js`);
function updateVehicle() {
  const current = vehicles.find((v) => v.id === data.vehicle);
  document.querySelector('.rpm-garage span').textContent = current.name;
}
function render() {
  const params = new URLSearchParams(location.search);
  updateVehicle();
  root.replaceChildren();
  module.render({
    root,
    page,
    params,
    data,
    parts,
    vehicles,
    plate,
    kindOf,
    primarySeller,
    sellerNames,
    timestamp,
    partner,
    shops,
    esc,
    won,
    url,
    go,
    save,
    ask,
    notify,
    partImage,
    stageText,
    orderTotal,
    makeQuotes,
    stamp,
  });
}
render();
const notice = sessionStorage.getItem('rpm:notice');
if (notice) {
  notify(notice);
  sessionStorage.removeItem('rpm:notice');
}
function sync() {
  const latest = read();
  if ((latest?.revision || 0) === data.revision) return;
  if (dialog.open) dialog.close('no');
  data = latest || initial();
  render();
  notify('다른 창의 변경 사항을 반영했습니다.');
}
addEventListener('storage', (event) => {
  if (event.key === key) sync();
});
addEventListener('pageshow', (event) => {
  if (event.persisted) sync();
});
