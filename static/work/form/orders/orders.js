import { products, finishes, amount } from '../products.js';

(() => {
  const $ = selector => document.querySelector(selector);
  const text = (selector, value) => { $(selector).textContent = value; };
  const stages = ['주문 접수', '배송 준비 중', '배송 중', '배송 완료'];
  const filters = ['전체', '변경 요청', '준비 중', '배송 중', '완료'];
  const reasons = ['해당 날짜의 배송 예약이 마감됐습니다.', '해당 지역은 요청하신 날짜에 배송하지 않습니다.'];
  const dateFormat = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', timeZone: 'UTC' });
  const day = 86400000;
  const today = Math.floor((Date.now() + 9 * 3600000) / day);
  const dateAt = offset => new Date((today + offset) * day);
  const date = offset => dateFormat.format(dateAt(offset));
  const slots = Array.from({ length: 12 }, (_, i) => i + 2).filter(i => dateAt(i).getUTCDay() !== 0);
  const on = offset => dateAt(offset).getUTCDay() === 0 ? offset + 1 : offset;
  const examples = [
    ['F-1084', 'arc', 'cobalt', '김*현', '서울 성동구', 1, on(3)],
    ['F-1083', 'disc', 'oak', '박*민', '경기 과천시', 1, on(2)],
    ['F-1082', 'grid', 'ink', '최*선', '서울 종로구', 1, on(6)],
    ['F-1081', 'dome', 'oak', '이*연', '서울 서초구', 2, 0],
    ['F-1080', 'arc', 'ink', '정*원', '경기 성남시', 1, 0],
    ['F-1079', 'grid', 'oak', '신*호', '인천 연수구', 2, 0],
    ['F-1078', 'dome', 'cobalt', '조*영', '서울 마포구', 3, -1],
    ['F-1077', 'disc', 'ink', '윤*준', '서울 용산구', 3, -2],
  ].map(([id, piece, finish, name, area, stage, delivery], i) => ({
    id, piece, finish, name, area, stage, delivery, quantity: 1, ordered: -2 - i,
  }));
  const checkout = $('#purchase');
  const params = new URLSearchParams(location.search);
  const piece = params.get('piece');
  const finish = params.get('finish');
  const validProduct = Object.hasOwn(products, piece) && Object.hasOwn(finishes, finish);
  let mine = params.get('order');
  const key = 'form:delivery-demo:v1';
  const dialog = $('dialog');
  const search = $('.search input');
  const mobile = matchMedia('(max-width: 900px)');
  let selected;
  let buying = false;
  let filter = 0;
  let staff = false;
  let local = true;
  let state;

  function initial() {
    return { today, purchases: [], updates: { 'F-1083': { request: on(7), log: [`배송일 변경 요청 · ${date(on(7))}`] } } };
  }
  function readState() {
    if (!local) return state;
    try {
      const stored = JSON.parse(localStorage.getItem(key));
      if (!stored) return initial();
      stored.purchases ??= [];
      if (stored.today === today) return stored;

      // Seed orders roll daily. Keep actual selections and their calendar dates.
      const fresh = initial();
      const delta = today - stored.today;
      for (const item of stored.purchases) {
        item.ordered -= delta;
        item.delivery -= delta;
        fresh.purchases.push(item);
        const update = stored.updates[item.id];
        if (!update) continue;
        if (update.delivery != null) update.delivery -= delta;
        if (update.request != null) update.request -= delta;
        fresh.updates[item.id] = update;
      }
      return fresh;
    } catch (error) {
      if (error.name !== 'SecurityError') throw error;
      local = false;
      return initial();
    }
  }
  function save() {
    if (!local) return;
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch (error) {
      if (!['SecurityError', 'QuotaExceededError'].includes(error.name)) throw error;
      local = false;
    }
  }
  function model(base) {
    const { piece, finish, quantity } = base;
    const { name: model, ko: type } = products[piece];
    const { name, area } = base.destination == null ? base : examples[base.destination];
    const { stage = base.stage, delivery = base.delivery, log = [], message, request } = state.updates[base.id] || {};
    return { ...base, name, area, stage, delivery, log, message, request, model, type, color: finishes[finish].ko,
      photo: `../${piece}-${finish}.webp`, total: amount(piece, quantity) };
  }
  function showProduct(item) {
    const img = $('#order-photo');
    img.src = item.photo;
    img.alt = `${item.model} ${item.type} · ${item.color}`;
    text('#model', item.model);
    text('#finish', `${item.type}\n${item.color}`);
  }
  function prepareCheckout() {
    const item = model({ piece, finish, quantity: 1 });
    const fields = checkout.elements;
    showProduct(item);
    text('#description', `${item.model} ${item.type} · ${item.color} · ${item.total}`);
    $('#edit').href = `../?piece=${piece}&finish=${finish}`;
    if (fields.quantity.length) return;
    for (let n = 1; n <= 10; n++) fields.quantity.add(new Option(`${n}개`, n));
    for (const [i, address] of examples.entries()) {
      fields.destination.add(new Option(`${address.area} · ${address.name}`, i));
    }
    for (const n of slots) fields.delivery.add(new Option(date(n), n));
    fields.quantity.onchange = () => { $('#amount').value = amount(piece, Number(fields.quantity.value)); };
    fields.quantity.onchange();
  }
  checkout.onsubmit = event => {
    event.preventDefault();
    if (!buying) return;
    const fields = checkout.elements;
    state = readState();
    const last = state.purchases[0] || examples[0];
    mine = `F-${Number(last.id.slice(2)) + 1}`;
    state.purchases.unshift({
      id: mine, piece, finish, destination: Number(fields.destination.value), stage: 1, ordered: 0,
      quantity: Number(fields.quantity.value), delivery: Number(fields.delivery.value),
    });
    save();
    history.replaceState(null, '', `?order=${mine}#track`);
    route();
    text('#feedback', '주문이 접수되었습니다.');
    $('#order-title').focus({ preventScroll: true });
  };
  function label(order) {
    return order.request != null ? '변경 요청' : stages[order.stage];
  }
  function customer() {
    const orders = [...state.purchases, examples[0]];
    const order = model(orders.find(o => o.id === mine) || orders[0]);
    mine = order.id;
    const list = $('#my-orders');
    list.hidden = orders.length === 1;
    list.replaceChildren(...orders.map(o => new Option(`${o.id} · ${products[o.piece].name} · ${finishes[o.finish].ko} ${o.quantity}개`, o.id)));
    list.value = mine;
    list.onchange = () => {
      mine = list.value;
      history.replaceState(null, '', `?order=${mine}#track`);
      render();
    };
    showProduct(order);
    text('#product-line', `${order.model} ${order.type} ${order.quantity}개`);
    text('#reference', `주문번호 ${mine}`);
    text('#ordered', `${date(order.ordered)} 주문`);
    text('#order-title', stages[order.stage]);
    $('#progress').replaceChildren(...stages.map((name, i) => {
      const item = document.createElement('li');
      item.textContent = name.replace('배송 준비 중', '준비 중');
      item.classList.toggle('done', i <= order.stage);
      if (i === order.stage) item.setAttribute('aria-current', 'step');
      return item;
    }));
    text('#delivery-label', order.stage === 3 ? '배송 완료일' : '배송 예정일');
    text('#date', date(order.delivery));
    text('#recipient', order.name);
    text('#address', order.area);
    text('#price', order.total);
    text('#total', order.total);
    text('#feedback', order.request != null ? `${date(order.request)} 변경 요청을 확인하고 있습니다.` : order.message || '');
    const change = $('#change');
    change.hidden = order.stage !== 1;
    change.textContent = order.request != null ? '변경 요청 취소' : '배송일 변경';
    change.onclick = () => ask(order, order.request != null ? 'withdraw' : 'request');
  }

  const matches = (order, i) => i === 0 || i === (order.request != null ? 1 : order.stage + 1);
  function renderQueue() {
    const query = search.value.trim().toLowerCase().replace(/[-\s]/g, '');
    const orders = [...state.purchases, ...examples].map(model).filter(o => !query || [o.id, o.area, `${o.model} ${o.type}`, o.color, o.name]
      .some(value => value.toLowerCase().replace(/[-\s]/g, '').includes(query)));
    $('#filters').replaceChildren(...filters.map((name, i) => {
      const button = document.createElement('button');
      button.setAttribute('aria-pressed', i === filter);
      button.textContent = `${name} ${orders.filter(order => matches(order, i)).length}`;
      button.onclick = () => {
        filter = i;
        renderQueue();
        $('#filters').children[i].focus({ preventScroll: true });
      };
      return button;
    }));
    const visible = orders.filter(order => matches(order, filter)).sort((a, b) => Number(b.request != null) - Number(a.request != null));
    const current = visible.find(order => order.id === selected) || visible[0];
    $('#orders').replaceChildren(...visible.map(order => {
      const row = document.createElement('button');
      row.className = 'order';
      row.dataset.id = order.id;
      row.setAttribute('aria-pressed', order === current);
      row.innerHTML = `<span class="item"><img src="${order.photo}" alt=""><span><strong>${order.model} ${order.type}</strong><small>${order.id} · ${order.color}</small></span></span>
        <span class="area">${order.area}</span><span class="when">${date(order.delivery)}</span><span class="state">${label(order)}</span>`;
      row.lastElementChild.dataset.status = order.request != null ? 'pending' : order.stage;
      row.onclick = () => {
        selected = order.id;
        $('#orders [aria-pressed=true]')?.setAttribute('aria-pressed', 'false');
        row.setAttribute('aria-pressed', 'true');
        $('#office').classList.add('viewing');
        detail(order);
        if (mobile.matches) $('#sheet').focus();
      };
      return row;
    }));
    $('.empty').hidden = !!current;
    $('#sheet').hidden = !current;
    if (!current) $('#office').classList.remove('viewing');
    else {
      selected = current.id;
      detail(current);
    }
  }

  function detail(order) {
    text('#staff-ref', order.id);
    text('#staff-status', stages[order.stage]);
    $('#staff-photo').src = order.photo;
    text('#staff-name', `${order.model} ${order.type}`);
    text('#variant', `${order.color} · ${order.quantity}개`);
    const fields = [['주문일', date(order.ordered)], ['결제 금액', order.total], ['받는 분', order.name], ['배송지', order.area], ['배송일', date(order.delivery)]];
    $('#staff-facts').innerHTML = fields.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    const decision = $('#decision');
    decision.replaceChildren();
    if (order.request != null) {
      decision.innerHTML = `<h3>배송일 변경 요청</h3><p>${date(order.delivery)} <span>→</span> <strong>${date(order.request)}</strong></p>
        <div class="actions"><button class="secondary">거절</button><button class="primary">변경 승인</button></div>`;
      decision.querySelector('.secondary').onclick = () => ask(order, 'reject');
      decision.querySelector('.primary').onclick = () => ask(order, 'approve');
    } else if (order.stage === 1 && order.delivery > 0) {
      const note = document.createElement('span');
      note.textContent = `${date(order.delivery)}부터 배송을 시작할 수 있습니다.`;
      decision.append(note);
    } else if (order.stage < 3) {
      const button = document.createElement('button');
      button.className = 'primary';
      button.textContent = order.stage === 1 ? '배송 시작' : '배송 완료 처리';
      button.onclick = () => ask(order, 'advance');
      decision.append(button);
    }
    $('#history ol').replaceChildren(...[...order.log, `${date(order.ordered)} 주문 접수`].map(line => {
      const entry = document.createElement('li');
      entry.textContent = line;
      return entry;
    }));
  }

  function ask(order, action) {
    const newDay = order?.request;
    const current = order && date(order.delivery);
    const start = order?.stage === 1;
    const prompts = {
      request: ['배송일 변경', `현재 배송일은 ${current}입니다. 변경할 날짜를 선택해 주세요.`, '변경 요청'],
      withdraw: ['변경 요청을 취소할까요?', `${current}에 배송합니다.`, '요청 취소'],
      approve: ['배송일을 변경할까요?', `${order?.id} · ${current} → ${newDay != null ? date(newDay) : ''}`, '승인'],
      reject: ['변경 요청 거절', '고객에게 표시할 사유를 선택해 주세요.', '거절'],
      advance: [start ? '배송을 시작할까요?' : '배송을 완료할까요?', `${order?.id} · ${order?.area} · ${order?.model}${start ? ' · 오늘 출발' : ' · 오늘 설치 완료'}`, start ? '배송 시작' : '완료'],
      reset: ['주문을 초기화할까요?', '추가한 주문과 배송일 변경 내역을 모두 지웁니다.', '초기화'],
    };
    const [title, info, button] = prompts[action];
    text('#prompt', title);
    text('#explanation', info);
    text('#confirm', button);
    const options = action === 'request' ? slots.filter(n => n !== order.delivery).slice(0, 6).map(n => [n, date(n)])
      : action === 'reject' ? reasons.map((reason, i) => [i, reason]) : [];
    const choices = $('#choices');
    choices.hidden = !options.length;
    choices.className = action;
    choices.innerHTML = options.map(([value, name]) => `<label><input type="radio" name="option" value="${value}" required>${name}</label>`).join('');
    const confirm = $('#confirm');
    confirm.disabled = !!options.length;
    choices.onchange = () => { confirm.disabled = false; };
    dialog.querySelector('form').onsubmit = event => {
      event.preventDefault();
      const choice = Number(new FormData(event.target).get('option'));
      dialog.close();
      if (action === 'reset') {
        state = initial();
        selected = mine = examples[0].id;
        if (!buying) history.replaceState(null, '', staff ? './#staff' : './#track');
        clearFilters();
      } else {
        const latest = readState();
        if (JSON.stringify(latest.updates[order.id]) !== JSON.stringify(state.updates[order.id])) {
          state = latest;
          render();
          text('#notice', '다른 화면에서 주문이 바뀌었습니다. 다시 확인해 주세요.');
          return;
        }
        state = latest;
        const patch = state.updates[order.id] ??= { log: [] };
        let entry;
        if (action === 'request') {
          patch.request = choice;
          entry = `배송일 변경 요청 · ${date(choice)}`;
        } else if (action === 'withdraw') {
          entry = '배송일 변경 요청 취소';
          patch.request = null;
          patch.message = '변경 요청을 취소했습니다.';
        } else if (action === 'approve') {
          patch.delivery = newDay;
          patch.request = null;
          entry = `배송일 변경 승인 · ${current} → ${date(newDay)}`;
          patch.message = '요청하신 날짜로 배송일을 변경했습니다.';
        } else if (action === 'reject') {
          patch.request = null;
          entry = `변경 거절 · ${reasons[choice]}`;
          patch.message = `${reasons[choice]} 기존 배송일은 그대로 유지됩니다.`;
        } else {
          patch.stage = order.stage + 1;
          patch.delivery = 0;
          entry = `${date(0)} ${start ? '배송 시작' : '배송 완료'}`;
          patch.message = '';
        }
        patch.log.unshift(entry);
        if (staff && filter && !matches(model(order), filter)) filter = 0;
      }
      save();
      render();
      if (staff && mobile.matches && $('#office').classList.contains('viewing')) $('#sheet').focus();
    };
    dialog.showModal();
  }

  function clearFilters() {
    filter = 0;
    search.value = '';
    $('#office').classList.remove('viewing');
  }
  function render() {
    text('#notice', '');
    const count = Object.values(state.updates).filter(o => o.request != null).length;
    text('#pending', count || '');
    if (!local) text('footer span', '가상 주문 · 창을 닫으면 초기화됩니다.');
    if (staff) renderQueue();
    else if (buying) prepareCheckout();
    else if (!$('#customer').hidden) customer();
  }
  function route() {
    dialog.close();
    staff = location.hash === '#staff';
    buying = location.hash === '#checkout' && validProduct;
    clearFilters();
    selected = mine || state.purchases[0]?.id || examples.find(o => state.updates[o.id]?.request)?.id || examples[0].id;
    const invalid = location.hash === '#checkout' && !validProduct;
    $('#invalid-product').hidden = !invalid;
    $('#customer').hidden = staff || invalid;
    $('#customer').setAttribute('aria-labelledby', buying ? 'checkout-title' : 'order-title');
    checkout.hidden = !buying;
    $('.receipt').hidden = buying;
    $('#office').hidden = !staff;
    document.title = `${staff ? '주문 관리' : buying ? '주문서' : '주문 조회'} · FORM`;
    for (const a of document.querySelectorAll('nav a')) {
      if (!buying && a.hash === (staff ? '#staff' : '#track')) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    render();
    window.scrollTo(0, 0);
  }
  $('#reset').onclick = () => ask(null, 'reset');
  $('#dismiss').onclick = () => dialog.close();
  $('#clear').onclick = () => { clearFilters(); renderQueue(); search.focus(); };
  $('#list').onclick = () => {
    $('#office').classList.remove('viewing');
    $('#orders [aria-pressed=true]').focus();
  };
  search.oninput = renderQueue;
  addEventListener('hashchange', route);
  addEventListener('pageshow', event => {
    if (!event.persisted) return;
    state = readState();
    route();
  });
  addEventListener('storage', event => {
    if (event.key !== key || !local) return;
    const interrupted = dialog.open;
    dialog.close();
    state = readState();
    render();
    if (interrupted) text('#notice', '다른 화면에서 주문이 바뀌었습니다. 다시 확인해 주세요.');
  });
  state = readState();
  route();
})();
