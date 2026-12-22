// 고객 문의, 익명 제보, FAQ 화면. 접수 내용은 모두 가상이다.
import { ask, esc, go, href, list, missing, notify, openForm, options, visibility } from './ui.js';

const STATUSES = { RECEIVED: '접수', PROCESSING: '처리 중', COMPLETED: '답변 완료' };

const inquiry = (id, status, createdAt, writer, title, contents, memo = '') => ({
  id, status, createdAt, writer, email: 'demo@example.invalid', phone: '010-****-0000', title, contents, memo,
});
const sampleInquiries = () => [
  inquiry(12, 'RECEIVED', '2026-12-21 16:42', '고객 A', '법인 입찰 서류', '법인으로 입찰할 때 준비할 서류를 알려주세요.'),
  inquiry(11, 'RECEIVED', '2026-12-21 11:08', '고객 B', '현장 방문 가능 여부', '입찰 전에 건물 내부를 볼 수 있는지 궁금합니다.'),
  inquiry(10, 'PROCESSING', '2026-12-18 15:20', '고객 C', '담보신탁 상담 절차', '담보신탁을 검토하고 있습니다.\n상담 순서와 걸리는 기간을 알려주세요.', '상담 가능한 날짜를 확인하고 있음.'),
  inquiry(9, 'PROCESSING', '2026-12-17 09:55', '고객 D', '첨부 파일 확인 요청', '공고 첨부 파일이 열리지 않습니다.'),
  inquiry(8, 'COMPLETED', '2026-12-15 14:31', '고객 E', '신탁원부 발급 방법', '신탁원부를 어디서 발급받는지 궁금합니다.', '등기소 발급 절차를 안내함.'),
  inquiry(7, 'COMPLETED', '2026-12-11 10:12', '고객 F', '수의계약 진행 여부', '유찰된 물건을 수의계약으로 살 수 있나요?'),
  inquiry(6, 'RECEIVED', '2026-12-09 17:03', '고객 G', '분양관리신탁 대상', '작은 상가도 분양관리신탁을 이용할 수 있나요?'),
  inquiry(5, 'COMPLETED', '2026-12-04 13:44', '고객 H', '잔금 납부 일정', '잔금 납부 기한은 공고 어디에서 볼 수 있나요?'),
  inquiry(4, 'COMPLETED', '2026-11-27 11:26', '고객 I', '관리신탁 비용', '업무시설의 관리신탁 비용을 상담하고 싶습니다.'),
  inquiry(3, 'COMPLETED', '2026-11-20 09:18', '고객 J', '방문 상담 시간', '방문 상담이 가능한 요일과 시간을 알려주세요.'),
  inquiry(2, 'COMPLETED', '2026-11-13 16:07', '고객 K', '토지신탁 제출 서류', '토지이용계획 확인서도 내야 하나요?'),
  inquiry(1, 'COMPLETED', '2026-11-06 10:39', '고객 L', '물건 검색 방법', '매각 물건을 지역별로 찾는 방법이 궁금합니다.'),
];

const report = (id, createdAt, title, contents, ...files) => ({ id, createdAt, title, contents, files });
const sampleReports = () => [
  report(6, '2026-12-19 14:25', '선물 수령 기준', '거래처에서 받은 기념품을 신고해야 하는지 알고 싶습니다.', '예시_기준표.txt'),
  report(5, '2026-12-14 10:02', '비품 반출 기록', '공용 비품을 반출할 때 반납일도 함께 적으면 좋겠습니다.'),
  report(4, '2026-12-08 16:51', '윤리강령 교육 자료', '새로 입사한 직원이 볼 수 있는 교육 자료가 필요합니다.'),
  report(3, '2026-11-25 09:36', '문서 보관함 점검', '공용 문서 보관함의 잠금 상태를 정기적으로 확인해 주세요.', '예시_점검표.txt', '예시_배치도.txt'),
  report(2, '2026-11-18 13:14', '제보 처리 순서', '제보를 접수한 뒤 어떤 순서로 확인하는지 궁금합니다.'),
  report(1, '2026-11-04 11:47', '이해상충 신고 양식', '신고 양식에 작성 예시가 있으면 좋겠습니다.', '예시_신고서.txt'),
];

const backLink = (view) => `<a class="btn btn-outline-secondary" href="${href(view)}"><i class="bi bi-arrow-left"></i> 목록</a>`;

function renderInquiries({ root, data, commit }) {
  const checks = () => [...root.querySelectorAll('[data-check]')];
  const all = () => root.querySelector('[data-check-all]');
  const mark = () => {
    const count = checks().filter((check) => check.checked).length;
    all().checked = count > 0 && count === checks().length;
    all().indeterminate = count > 0 && count < checks().length;
  };
  const refresh = list(root, {
    rows: () => data.inquiries,
    columns: [
      ['선택', (row) => `<label class="check-cell"><input class="form-check-input" type="checkbox" data-check value="${row.id}" aria-label="${esc(row.title)} 선택"></label>`, 'check'],
      ['순번', (_, n) => n, 'seq'],
      ['제목', (row) => `<a href="${href(`inquiry/${row.id}`)}">${esc(row.title)}</a>`, 'main'],
      ['작성자', (row) => esc(row.writer)],
      ['처리 상태', (row) => STATUSES[row.status]],
      ['접수 일시', (row) => esc(row.createdAt)],
    ],
    search: [['제목', (row) => row.title], ['내용', (row) => row.contents]],
    filters: [{ label: '처리 상태 전체', options: Object.entries(STATUSES), value: (row) => row.status }],
    actions: `
      <label class="check-all"><input class="form-check-input" type="checkbox" data-check-all> 현재 페이지 전체</label>
      <button type="button" class="btn btn-outline-secondary" data-status="PROCESSING">처리 중</button>
      <button type="button" class="btn btn-outline-secondary" data-status="COMPLETED">답변 완료</button>
      <button type="button" class="btn btn-outline-danger" data-delete>삭제</button>`,
    onRow: (row) => go(`inquiry/${row.id}`),
    afterRender(tbody) {
      tbody.onchange = mark;
      mark();
    },
  });

  all().onchange = () => {
    for (const check of checks()) check.checked = all().checked;
  };
  const selected = () => {
    const ids = new Set(checks().filter((check) => check.checked).map((check) => Number(check.value)));
    if (!ids.size) notify('문의를 선택하세요.');
    return ids;
  };
  root.querySelector('[data-delete]').onclick = async () => {
    const ids = selected();
    if (!ids.size || !(await ask(`문의 ${ids.size}건을 삭제할까요?`))) return;
    if (commit('inquiries', data.inquiries.filter((row) => !ids.has(row.id)), `고객 문의 ${ids.size}건 삭제`)) refresh();
  };
  for (const button of root.querySelectorAll('[data-status]')) {
    button.onclick = () => {
      const ids = selected();
      const { status } = button.dataset;
      const next = data.inquiries.map((row) => (ids.has(row.id) ? { ...row, status } : row));
      if (ids.size && commit('inquiries', next, `고객 문의 ${ids.size}건 ${STATUSES[status]} 처리`)) refresh();
    };
  }
}

function renderInquiry(ctx) {
  const { root, data, id, commit } = ctx;
  const row = data.inquiries.find((item) => item.id === id);
  if (!row) return missing(root, '문의가 없습니다.', href('inquiry'));
  root.innerHTML = `<div class="stack">
    <div>${backLink('inquiry')}</div>
    <article class="panel">
      <h2>${esc(row.title)}</h2>
      <dl class="facts">${[
        ['처리 상태', STATUSES[row.status]], ['작성자', row.writer], ['접수 일시', row.createdAt], ['이메일', row.email], ['전화번호', row.phone],
      ].map(([name, value]) => `<div><dt>${name}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
      <div class="long-text">${esc(row.contents)}</div>
    </article>
    <form class="panel" data-memo>
      <h2><label for="inquiry-memo">처리 메모</label></h2>
      <textarea class="form-control" id="inquiry-memo" name="memo" rows="3" maxlength="1000" required${row.memo ? ' readonly' : ''}>${esc(row.memo)}</textarea>
      <div class="actions">${row.memo
        ? '<button type="button" class="btn btn-outline-danger" data-delete>메모 삭제</button>'
        : '<button type="submit" class="btn btn-primary">메모 등록</button>'}</div>
    </form>
  </div>`;
  const setMemo = (memo, message) => {
    const next = data.inquiries.map((item) => (item === row ? { ...item, memo } : item));
    if (commit('inquiries', next, message)) renderInquiry(ctx);
  };
  const form = root.querySelector('[data-memo]');
  form.onsubmit = (event) => {
    event.preventDefault();
    const memo = form.elements.memo.value.trim();
    if (memo) setMemo(memo, '문의 메모 등록');
    else notify('메모를 입력하세요.');
  };
  form.querySelector('[data-delete]')?.addEventListener('click', async () => {
    if (await ask('메모를 삭제할까요?')) setMemo('', '문의 메모 삭제');
  });
}

function renderReports({ root, data }) {
  list(root, {
    rows: () => data.reports,
    columns: [
      ['순번', (_, n) => n, 'seq'],
      ['제목', (row) => `<a href="${href(`asset/${row.id}`)}">${esc(row.title)}</a>`, 'main'],
      ['내용', (row) => esc(row.contents), 'wrap'],
      ['첨부', (row) => (row.files.length ? `${row.files.length}개` : '-')],
      ['접수 일시', (row) => esc(row.createdAt)],
    ],
    search: [['제목', (row) => row.title]],
    onRow: (row) => go(`asset/${row.id}`),
  });
}

function renderReport({ root, data, id }) {
  const row = data.reports.find((item) => item.id === id);
  if (!row) return missing(root, '제보가 없습니다.', href('asset'));
  const sample = (name) => `data:text/plain;charset=utf-8,${encodeURIComponent(`제보: ${row.title}\n파일: ${name}\n`)}`;
  root.innerHTML = `<div class="stack">
    <div>${backLink('asset')}</div>
    <article class="panel">
      <h2>${esc(row.title)}</h2>
      <p class="muted">${esc(row.createdAt)}</p>
      <div class="long-text">${esc(row.contents)}</div>
    </article>
    <section class="panel">
      <h2>첨부 파일</h2>
      ${row.files.map((name) => `<div class="file-row"><span>${esc(name)}</span>
        <a class="btn btn-sm btn-outline-secondary" href="${esc(sample(name))}" download="${esc(name)}" aria-label="${esc(name)} 다운로드">다운로드</a></div>`).join('')
        || '<p class="muted">첨부 파일이 없습니다.</p>'}
    </section>
  </div>`;
}

function renderAccess(ctx) {
  const { root, data, commit } = ctx;
  const access = data.assetAccess;
  root.innerHTML = `<section class="panel">
    <h2>제보함 접속 코드</h2>
    <p class="muted">화면 확인용 코드입니다. 실제 로그인에는 쓰이지 않습니다.</p>
    <dl class="facts">
      <div><dt>접속 코드</dt><dd data-code>${esc(access.code)}</dd></div>
      <div><dt>수정 IP</dt><dd>${esc(access.ipAddress)}</dd></div>
      <div><dt>수정일</dt><dd>${esc(access.createdAt)}</dd></div>
    </dl>
    <div class="actions"><button type="button" class="btn btn-primary" data-renew>새 코드 발급</button></div>
  </section>`;
  root.querySelector('[data-renew]').onclick = async () => {
    if (!(await ask('새 접속 코드를 발급할까요?'))) return;
    const number = (Number(access.code.slice(5)) + 1 + Math.floor(Math.random() * 8999)) % 9000;
    const createdAt = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).slice(0, 16);
    if (commit('assetAccess', { ...access, code: `DEMO-${String(number).padStart(4, '0')}`, createdAt }, '익명 제보 접속 코드 변경')) renderAccess(ctx);
  };
}

/** 분류 안에서 order번째 자리에 넣는다. 노출 순서는 faqItems의 배열 순서다. */
function placeFaq(items, item, order) {
  const next = items.filter((row) => row.id !== item.id);
  const siblings = next.filter((row) => row.menuId === item.menuId);
  const at = order <= siblings.length ? next.indexOf(siblings[order - 1]) : next.length;
  next.splice(at, 0, item);
  return next;
}

function renderFaq({ root, params, data, commit }) {
  const menu = data.faqMenus.find((row) => String(row.id) === params.get('menuId')) ?? data.faqMenus[0];
  const inMenu = (menuId) => data.faqItems.filter((row) => row.menuId === menuId);
  root.innerHTML = `<nav class="choice-tabs" aria-label="FAQ 분류">${data.faqMenus
    .map((row) => `<a href="${esc(href('faq', { menuId: row.id }))}"${row === menu ? ' aria-current="page"' : ''}>${esc(row.name)}</a>`)
    .join('')}</nav>`;

  function open(item) {
    const max = (menuId) => inMenu(menuId).filter((row) => row !== item).length + 1;
    const order = item ? inMenu(menu.id).indexOf(item) + 1 : max(menu.id);
    const submit = item ? '수정' : '등록';
    const form = openForm({
      title: `FAQ ${submit}`,
      submit,
      question: `FAQ를 ${submit}할까요?`,
      body: `
        <label class="field wide">질문 *<textarea class="form-control" name="question" rows="2" required>${esc(item?.question)}</textarea></label>
        <label class="field wide">답변 *<textarea class="form-control" name="answer" rows="6" required>${esc(item?.answer)}</textarea></label>
        <label class="field wide">분류<select class="form-select" name="menuId">${options(data.faqMenus.map((row) => [row.id, row.name]), menu.id)}</select></label>
        ${visibility(item?.visible ?? true)}
        <label class="field">순서<input class="form-control" type="number" name="order" min="1" max="${max(menu.id)}" required value="${order}"></label>`,
      check: (values) => (values.get('question').trim() && values.get('answer').trim() ? '' : '질문과 답변을 입력하세요.'),
      save(values) {
        const next = {
          id: item?.id ?? Math.max(0, ...data.faqItems.map((row) => row.id)) + 1,
          menuId: Number(values.get('menuId')),
          question: values.get('question').trim(),
          answer: values.get('answer').trim(),
          visible: values.get('visible') === 'yes',
        };
        if (!commit('faqItems', placeFaq(data.faqItems, next, Number(values.get('order'))), `FAQ ${submit}`)) return false;
        // 새 항목이나 옮긴 항목은 검색 조건 없이 그 분류에서 보여준다.
        if (item && next.menuId === menu.id) refresh();
        else go('faq', { menuId: next.menuId });
        return true;
      },
    });
    const { menuId, order: position } = form.elements;
    menuId.onchange = () => {
      const target = Number(menuId.value);
      position.max = max(target);
      position.value = item && target === menu.id ? order : position.max;
    };
  }

  const refresh = list(root, {
    rows: () => inMenu(menu.id).map((item, i) => ({ item, order: i + 1 })),
    columns: [
      ['순서', ({ order }) => order, 'seq'],
      ['질문과 답변', ({ item }) => `<strong>${esc(item.question)}</strong><div class="long-text">${esc(item.answer)}</div>`, 'main wrap'],
      ['노출', ({ item }) => (item.visible ? '공개' : '비공개')],
      ['관리', ({ item }) => `
        <button type="button" class="btn btn-sm btn-outline-secondary" data-edit="${item.id}" aria-label="${esc(item.question)} 수정">수정</button>
        <button type="button" class="btn btn-sm btn-outline-danger" data-delete="${item.id}" aria-label="${esc(item.question)} 삭제">삭제</button>`, 'tools'],
    ],
    search: [['질문', ({ item }) => item.question], ['답변', ({ item }) => item.answer]],
    actions: '<button type="button" class="btn btn-primary" data-write>FAQ 등록</button>',
    onRow: ({ item }) => open(item),
  });

  root.querySelector('[data-write]').onclick = () => open();
  root.querySelector('tbody').addEventListener('click', async ({ target }) => {
    const button = target.closest('[data-edit],[data-delete]');
    if (!button) return;
    const { edit, delete: remove } = button.dataset;
    const item = data.faqItems.find((row) => row.id === Number(edit ?? remove));
    if (edit) open(item);
    else if (await ask('FAQ를 삭제할까요?') && commit('faqItems', data.faqItems.filter((row) => row !== item), 'FAQ 삭제')) refresh();
  });
}

const views = { inquiry: renderInquiries, asset: renderReports, 'asset/access': renderAccess, faq: renderFaq };

export function render(ctx) {
  const { view, data } = ctx;
  data.inquiries ??= sampleInquiries();
  data.reports ??= sampleReports();
  data.assetAccess ??= { code: 'DEMO-2741', ipAddress: '192.0.2.10', createdAt: '2026-12-01 09:00' };
  (views[view] ?? (view.startsWith('inquiry') ? renderInquiry : renderReport))(ctx);
}
