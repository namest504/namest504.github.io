// 고객지원과 활용 상담 화면. 입력값은 확인에만 쓰고 전송하거나 저장하지 않는다.

const CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 9 7 7 7-7" /></svg>';

const PRIVATE = [
  /[^\s@]+@[^\s@]+\.[^\s@]+/,
  /(?<!\d)(?:\+82[-. ]?|0)\d{1,2}[-. ]?\d{3,4}[-. ]?\d{4}(?!\d)/,
  /(?<!\d)\d{6}-?[1-8]\d{6}(?!\d)/,
  /(?<!\d)\d{3,6}-\d{2,6}-\d{4,8}(?!\d)/,
  /(?<!\d)\d{12,14}(?!\d)/,
];

const link = (view, label, plain) =>
  `<a class="support-button${plain ? ' support-button-plain' : ''}" href="?view=${view}">${label}</a>`;
const section = (title, body) => `<section class="support-section"><h2>${title}</h2><div>${body}</div></section>`;
const list = (rows) => `<dl class="support-list">${rows.map(([name, text]) => `<div><dt>${name}</dt><dd>${text}</dd></div>`).join('')}</dl>`;
const bullets = (rows) => `<ul class="support-bullets">${rows.map((text) => `<li>${text}</li>`).join('')}</ul>`;
const steps = (rows) =>
  `<ol class="support-steps">${rows.map(([name, text, time]) => `<li><h3>${name}</h3><p>${text}</p>${time ? `<p class="support-time">${time}</p>` : ''}</li>`).join('')}</ol>`;

const dayFrom = (day, offset) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
};
const isWeekend = (day) => [0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay());
const dots = (day) => day.replaceAll('-', '.');

/* 입력 양식 */

const agreement = (text) => ({
  name: 'agree',
  label: '안내 확인',
  type: 'checks',
  options: [text],
  missing: '안내를 읽고 확인란에 체크해 주세요.',
});

function fieldHtml(field, esc) {
  const id = `support-${field.name}`;
  const described = `aria-describedby="${field.hint ? `${id}-hint ` : ''}${id}-error"`;
  const required = field.optional ? '' : ' aria-required="true"';
  const attributes = `id="${id}" name="${field.name}" ${described}${required}`;
  const options = (type) =>
    `<div class="support-options">${field.options
      .map(
        (option) =>
          `<label><input type="${type}" name="${field.name}" value="${esc(option)}" ${described}${option === field.initial ? ' checked' : ''} /><span>${esc(option)}</span></label>`,
      )
      .join('')}</div>`;

  const controls = {
    choice: () => options('radio'),
    checks: () => options('checkbox'),
    select: () =>
      `<select ${attributes}><option value="">${field.placeholder}</option>${field.options
        .map((option) => `<option value="${esc(option)}">${esc(option)}</option>`)
        .join('')}</select>`,
    text: () => `<input type="text" ${attributes} maxlength="${field.most}" />`,
    number: () => `<input type="number" ${attributes} min="1" max="${field.most}" step="any" inputmode="decimal" />`,
    date: () => `<input type="date" ${attributes} min="${field.from}" max="${field.to}" />`,
    textarea: () =>
      `<textarea ${attributes} rows="7" maxlength="${field.most}"></textarea><p class="support-length"><span data-length>0</span> / ${field.most}자</p>`,
    period: () => `<div class="support-period">
        <input type="date" name="${field.name}" aria-label="시작일" value="${field.initial[0]}" min="${field.from}" max="${field.to}" ${described}${required} />
        <span aria-hidden="true">~</span>
        <input type="date" name="${field.name}" aria-label="종료일" value="${field.initial[1]}" min="${field.from}" max="${field.to}" ${described}${required} />
      </div>
      <div class="support-ranges">${field.ranges
        .map(([label, days]) => `<button type="button" data-days="${days}">${label}</button>`)
        .join('')}</div>`,
  };

  const grouped = ['choice', 'checks', 'period'].includes(field.type);
  const label = `${field.label}${field.optional ? ' <small>선택</small>' : ''}`;
  return `<div class="support-field" data-field="${field.name}"${grouped ? ` role="${field.type === 'choice' ? 'radiogroup' : 'group'}" aria-labelledby="${id}-label"` : ''}>
    ${grouped ? `<span class="support-label" id="${id}-label">${label}</span>` : `<label class="support-label" for="${id}">${label}</label>`}
    <div class="support-control">
      ${controls[field.type]()}
      ${field.hint ? `<p class="support-hint" id="${id}-hint">${field.hint}</p>` : ''}
      <p class="support-error" id="${id}-error" hidden></p>
    </div>
  </div>`;
}

const formHtml = (form, esc) => `<form class="support-form" id="support-form" novalidate autocomplete="off">
    <div class="support-notice">
      <p>${form.notice}</p>
      ${form.lookup ? '' : '<button type="button" class="support-button support-button-plain" data-sample>예시로 채우기</button>'}
    </div>
    ${form.fields.map((field) => fieldHtml(field, esc)).join('')}
    <div class="support-actions"><button type="submit" class="support-button">${form.submit}</button></div>
  </form>
  <section class="support-result" tabindex="-1" aria-labelledby="support-result-title" hidden></section>`;

function readField(form, field) {
  const values = new FormData(form).getAll(field.name);
  return field.type === 'checks' || field.type === 'period' ? values : (values[0] ?? '').trim();
}

function problem(field, value) {
  const empty = field.type === 'period' ? value.includes('') : !value.length;
  if (empty) return field.optional ? '' : field.missing;
  if (field.type === 'text' || field.type === 'textarea') {
    if (value.length < field.least) return `${field.least}자 이상 적어 주세요.`;
    if (PRIVATE.some((pattern) => pattern.test(value))) return '연락처나 이메일, 계좌번호처럼 보이는 내용을 빼 주세요.';
  }
  return field.check?.(value) ?? '';
}

function bindForm(page, definition, esc) {
  const form = page.querySelector('.support-form');
  const result = page.querySelector('.support-result');

  const showError = (field, message) => {
    const row = form.querySelector(`[data-field="${field.name}"]`);
    const error = row.querySelector('.support-error');
    error.textContent = message;
    error.hidden = !message;
    for (const input of row.querySelectorAll('input, select, textarea')) {
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
    return row;
  };
  const showLengths = () => {
    for (const area of form.querySelectorAll('textarea')) {
      area.parentElement.querySelector('[data-length]').textContent = area.value.length;
    }
  };
  const changed = (name) => {
    showError(definition.fields.find((field) => field.name === name), '');
    showLengths();
    result.hidden = true;
  };

  form.addEventListener('input', (event) => changed(event.target.name));

  form.addEventListener('click', (event) => {
    const button = event.target.closest('button[type="button"]');
    if (!button) return;
    if (button.dataset.days) {
      const field = definition.fields.find((entry) => entry.type === 'period');
      const [start, end] = form.querySelectorAll(`[name="${field.name}"]`);
      start.value = dayFrom(field.to, -button.dataset.days);
      end.value = field.to;
      changed(field.name);
      return;
    }
    for (const field of definition.fields) {
      if (field.sample === undefined) continue;
      for (const input of form.querySelectorAll(`[name="${field.name}"]`)) {
        if (input.type === 'radio' || input.type === 'checkbox') input.checked = [field.sample].flat().includes(input.value);
        else input.value = field.sample;
      }
      changed(field.name);
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const values = {};
    let firstInvalid;
    for (const field of definition.fields) {
      values[field.name] = readField(form, field);
      const message = problem(field, values[field.name]);
      const row = showError(field, message);
      if (message) firstInvalid ??= row.querySelector('input, select, textarea');
    }
    if (firstInvalid) {
      result.hidden = true;
      firstInvalid.focus();
      return;
    }
    if (definition.lookup) {
      result.innerHTML = definition.lookup(values);
    } else {
      // 직접 쓴 글은 결과에 옮기지 않고 글자 수만 보여 준다.
      const summary = definition.fields
        .filter((field) => field.name !== 'agree' && values[field.name].length)
        .map((field) => {
          const value = values[field.name];
          if (field.type === 'text' || field.type === 'textarea') return [field.label, `${value.length}자 입력`];
          if (field.type === 'date') return [field.label, dots(value)];
          if (field.type === 'number') return [field.label, `${Number(value).toLocaleString('ko-KR')}㎡`];
          return [field.label, esc([value].flat().join(', '))];
        });
      result.innerHTML = `<h2 id="support-result-title">${definition.done}</h2>
        <p>실제로 접수되지는 않았습니다. 적은 글은 화면에서 지웠고 따로 저장하지 않았습니다.</p>
        ${list(summary)}
        ${definition.after?.(values) ?? ''}
        <div class="support-actions"><button type="button" class="support-button support-button-plain" data-again>다시 작성</button></div>`;
      form.reset();
      showLengths();
      form.hidden = true;
    }
    result.hidden = false;
    result.focus();
  });

  result.addEventListener('click', (event) => {
    if (!event.target.closest('[data-again]')) return;
    result.hidden = true;
    form.hidden = false;
    form.querySelector('.support-field :is(input, select, textarea)').focus();
  });
}

const WRITE_NOTICE = '적은 내용은 전송하거나 저장하지 않습니다. 이름, 연락처, 계좌번호는 적지 마세요.';

/* 자주 묻는 질문 */

const compact = (text) => String(text).replace(/\s+/g, '').toLowerCase();

function faq(page, { params, data, esc }) {
  const items = data.faqMenus.flatMap((menu) =>
    data.faqItems.filter((item) => item.visible && item.menuId === menu.id).map((item) => ({ ...item, menu: menu.name })),
  );
  let selected = data.faqMenus.some((menu) => String(menu.id) === params.get('menuId')) ? params.get('menuId') : '';

  page.innerHTML = `<div class="support-faq-tools">
      <div class="support-tabs" role="group" aria-label="질문 분류">
        ${[{ id: '', name: '전체' }, ...data.faqMenus]
          .map((menu) => `<button type="button" data-menu="${esc(menu.id)}">${esc(menu.name)}</button>`)
          .join('')}
      </div>
      <input type="search" class="support-search" aria-label="질문과 답변 검색" placeholder="질문이나 답변 검색" autocomplete="off" />
    </div>
    <p class="support-count" role="status"></p>
    <div class="support-faqs">${items
      .map(
        (item) => `<details>
          <summary><span class="support-faq-menu">${esc(item.menu)}</span><span class="support-question">${esc(item.question)}</span>${CHEVRON}</summary>
          <div class="support-answer">${esc(item.answer)}</div>
        </details>`,
      )
      .join('')}</div>
    <div class="support-empty" hidden>
      <p>조건에 맞는 질문이 없습니다.</p>
      <button type="button" class="support-button support-button-plain" data-clear>전체 질문 보기</button>
    </div>
    <div class="support-next"><p>찾는 답이 없으면 문의를 남겨 주세요.</p>${link('customer-support/inquiry', '1:1 문의')}</div>`;

  const search = page.querySelector('.support-search');
  const buttons = [...page.querySelectorAll('[data-menu]')];
  const rows = [...page.querySelectorAll('details')].map((element, index) => ({
    element,
    menuId: String(items[index].menuId),
    text: compact(items[index].question + items[index].answer),
  }));

  const filter = () => {
    const keyword = compact(search.value);
    let count = 0;
    for (const row of rows) {
      const match = (!selected || row.menuId === selected) && row.text.includes(keyword);
      row.element.hidden = !match;
      if (match) count += 1;
    }
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.menu === selected));
    page.querySelector('.support-count').textContent = `질문 ${count}개`;
    page.querySelector('.support-empty').hidden = count > 0;
  };
  const choose = (menuId) => {
    selected = menuId;
    const url = new URL(location.href);
    if (menuId) url.searchParams.set('menuId', menuId);
    else url.searchParams.delete('menuId');
    history.replaceState(history.state, '', url.href.replace(/%2F/gi, '/'));
    filter();
  };

  search.addEventListener('input', filter);
  page.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.menu !== undefined) choose(button.dataset.menu);
    else {
      search.value = '';
      choose('');
      search.focus();
    }
  });
  filter();
}

/* 안내 화면 */

function protection(page) {
  page.innerHTML = `<p class="support-intro">처리 기준과 기간은 예시입니다.</p>
    ${section(
      '거래 전 확인',
      list([
        ['공고 내용', '면적과 금액, 입찰 기한은 공고 원문을 기준으로 봅니다. 요약과 다르면 먼저 문의해 주세요.'],
        ['현장 상태', '점유자가 있는지, 시설에 고장이 없는지 계약 전에 직접 확인합니다.'],
        ['비용 부담', '세금과 관리비, 수리비를 누가 내는지 계약서에서 확인합니다.'],
        ['계약 해제', '해제할 수 있는 조건과 돌려받는 금액을 서명 전에 확인합니다.'],
      ]),
    )}
    ${section(
      '불편 처리 순서',
      steps([
        ['접수 확인', '내용을 읽고 담당자를 정합니다.', '1영업일 안'],
        ['사실 확인', '관련 서류와 현장 기록을 살펴봅니다.', '5영업일 안'],
        ['답변', '확인한 사실과 조치 내용을 알립니다.', '10영업일 안'],
        ['재검토', '답변이 부족하면 다른 담당자가 다시 봅니다.', '답변 뒤 30일 안에 요청'],
      ]),
    )}
    ${section(
      '사칭 연락 주의',
      bullets([
        '입찰금이나 계약금을 직원 개인 계좌로 받지 않습니다.',
        '비밀번호나 인증번호를 묻지 않습니다.',
        '원격 조작 앱을 설치하라고 하지 않습니다.',
        '의심스러운 연락에는 답하지 말고 공고에 적힌 내용과 먼저 비교해 주세요.',
      ]),
    )}
    <div class="support-actions">${link(`customer-support/inquiry&amp;type=${encodeURIComponent('불편 접수')}`, '불편 접수')}${link('customer-support/faq', '자주 묻는 질문', true)}</div>`;
}

function guardian(page) {
  page.innerHTML = `<p class="support-intro">관리 부동산의 피해나 부당한 거래에 관한 익명 제보 양식입니다. 실제로 접수되지는 않습니다.</p>
    ${section(
      '제보 대상',
      list([
        ['부동산 피해', '무단 점유, 시설 훼손, 허가받지 않은 공사'],
        ['금품과 청탁', '직원이나 거래 업체가 금품, 접대, 특혜를 요구한 일'],
        ['입찰과 계약', '공개하지 않은 정보를 흘리거나 서류를 거짓으로 꾸민 일'],
        ['부당한 요구', '거래 관계를 이용해 계약에 없는 조건을 강요한 일'],
      ]),
    )}
    ${section(
      '작성 전 확인',
      bullets([
        '언제, 어디서, 무슨 일이 있었는지 순서대로 적어 주세요.',
        '직접 본 일과 전해 들은 일을 나누어 적어 주세요.',
        '자신이나 다른 사람을 알아볼 수 있는 정보는 빼 주세요.',
        '사람이 다칠 위험이 있으면 경찰이나 소방에 먼저 알려 주세요.',
      ]),
    )}
    ${section(
      '제보 처리 순서',
      steps([
        ['내용 확인', '제보 대상인지, 확인할 자료가 있는지 봅니다.'],
        ['조사', '관련 부서와 떨어진 담당자가 사실을 확인합니다.'],
        ['조치', '문제가 확인되면 바로잡고 재발을 막습니다.'],
      ]),
    )}
    <div class="support-actions">${link('customer-support/asset-guardian-write', '제보 작성')}${link('customer-support/inquiry', '일반 문의', true)}</div>`;
}

/* 작성 화면 */

function inquiry(page, { params, data, esc }) {
  const types = ['신탁 상담', '입찰·매각', '계약·서류', '불편 접수', '기타'];
  const listings = data.buy.filter((row) => row.visible).map((row) => row.title);
  const definition = {
    notice: WRITE_NOTICE,
    submit: '문의 내용 확인',
    done: '문의 입력을 확인했습니다',
    fields: [
      { name: 'type', label: '문의 종류', type: 'choice', options: types, initial: params.get('type'), missing: '문의 종류를 골라 주세요.', sample: '입찰·매각' },
      { name: 'listing', label: '관련 공고', type: 'select', options: listings, optional: true, placeholder: '관련 공고 없음', sample: listings[0] ?? '' },
      { name: 'title', label: '제목', type: 'text', least: 2, most: 60, missing: '제목을 적어 주세요.', sample: '현장 방문 가능 여부' },
      {
        name: 'content',
        label: '문의 내용',
        type: 'textarea',
        least: 10,
        most: 1000,
        missing: '문의 내용을 적어 주세요.',
        sample: '입찰 전에 건물 내부를 볼 수 있는지 궁금합니다.\n방문할 수 있는 요일과 준비할 서류를 알려 주세요.',
      },
      agreement('문의가 전송되지 않음을 확인했습니다.'),
    ],
  };
  page.innerHTML = formHtml(definition, esc);
  bindForm(page, definition, esc);
}

function guardianWrite(page, { esc }) {
  const definition = {
    notice: '적은 내용은 전송하거나 저장하지 않습니다. 실제 사건이나 사람을 알아볼 수 있는 내용은 적지 마세요.',
    submit: '제보 내용 확인',
    done: '제보 입력을 확인했습니다',
    fields: [
      {
        name: 'type',
        label: '제보 종류',
        type: 'choice',
        options: ['부동산 피해', '금품과 청탁', '입찰과 계약', '부당한 요구', '기타'],
        missing: '제보 종류를 골라 주세요.',
        sample: '부동산 피해',
      },
      {
        name: 'when',
        label: '발생 시기',
        type: 'select',
        options: ['지금도 계속됨', '최근 1주', '최근 1개월', '1개월보다 오래됨', '정확히 모름'],
        placeholder: '발생 시기 선택',
        missing: '발생 시기를 골라 주세요.',
        sample: '최근 1주',
      },
      {
        name: 'source',
        label: '알게 된 경위',
        type: 'choice',
        options: ['직접 봄', '전해 들음', '자료로 확인'],
        missing: '알게 된 경위를 골라 주세요.',
        sample: '직접 봄',
      },
      {
        name: 'content',
        label: '제보 내용',
        type: 'textarea',
        least: 20,
        most: 2000,
        missing: '제보 내용을 적어 주세요.',
        hint: '첨부 파일은 받지 않습니다.',
        sample: '비어 있는 가상 건물의 1층 출입문이 부서져 있습니다.\n안쪽에 공사 자재가 쌓여 있고 출입을 막는 안내가 없습니다.',
      },
      agreement('제보가 전송되지 않음을 확인했습니다.'),
    ],
  };
  page.innerHTML = formHtml(definition, esc);
  bindForm(page, definition, esc);
}

const PREPARE = {
  '빈 공간': ['층별 평면도', '최근 1년의 공실 현황'],
  '임대 조건': ['임대차 계약 현황', '월별 임대료와 관리비'],
  '매각 시점': ['등기사항증명서', '최근 세금 부과 내역'],
  '수리·용도 변경': ['건축물대장', '최근 수리 내역'],
};

function consulting(page, { esc }) {
  const today = demoStore.today();
  const first = dayFrom(today, 1);
  const last = dayFrom(today, 60);
  let sampleDay = dayFrom(today, 7);
  while (isWeekend(sampleDay)) sampleDay = dayFrom(sampleDay, 1);

  const definition = {
    notice: WRITE_NOTICE,
    submit: '신청 내용 확인',
    done: '상담 신청 입력을 확인했습니다',
    after: ({ concerns }) =>
      `<h3>상담 전에 준비할 자료</h3>${bullets(concerns.flatMap((concern) => PREPARE[concern]))}`,
    fields: [
      {
        name: 'property',
        label: '부동산 종류',
        type: 'choice',
        options: ['업무시설', '상가', '주택', '토지', '기타'],
        missing: '부동산 종류를 골라 주세요.',
        sample: '업무시설',
      },
      {
        name: 'area',
        label: '면적(㎡)',
        type: 'number',
        most: 1000000,
        missing: '면적을 숫자로 적어 주세요.',
        check: (value) => (value > 0 && value <= 1000000 ? '' : '면적은 0보다 크고 1,000,000㎡ 이하로 적어 주세요.'),
        sample: '1240',
      },
      {
        name: 'concerns',
        label: '상담할 내용',
        type: 'checks',
        options: Object.keys(PREPARE),
        missing: '상담할 내용을 하나 이상 골라 주세요.',
        hint: '여러 개를 고를 수 있습니다.',
        sample: ['빈 공간', '임대 조건'],
      },
      {
        name: 'method',
        label: '상담 방법',
        type: 'choice',
        options: ['현장 방문', '화상 상담'],
        missing: '상담 방법을 골라 주세요.',
        sample: '현장 방문',
      },
      {
        name: 'day',
        label: '희망일',
        type: 'date',
        from: first,
        to: last,
        missing: '희망일을 골라 주세요.',
        hint: '내일부터 60일 안의 평일을 고를 수 있습니다.',
        check: (value) => {
          if (value < first || value > last) return `${dots(first)}부터 ${dots(last)} 사이에서 골라 주세요.`;
          return isWeekend(value) ? '토요일과 일요일을 뺀 날짜를 골라 주세요.' : '';
        },
        sample: sampleDay,
      },
      {
        name: 'content',
        label: '추가 내용',
        type: 'textarea',
        optional: true,
        least: 10,
        most: 1000,
        sample: '두 개 층이 비어 있습니다. 나누어 임대하는 방법을 알고 싶습니다.',
      },
      agreement('신청이 접수되지 않음을 확인했습니다.'),
    ],
  };

  page.innerHTML = `<div class="support-lead">
      <div>
        <h2>비어 있는 부동산의 쓰임을 검토합니다</h2>
        <p>임대와 수리, 매각을 비교하고 필요한 비용과 기간을 정리합니다. 수익이 줄어든 건물도 상담할 수 있습니다.</p>
        <a class="support-button" href="#support-form">상담 신청</a>
      </div>
      <img src="office.webp" alt="나무 옆에 선 밝은 벽돌 사무용 건물" width="760" height="504" />
    </div>
    ${section(
      '검토 내용',
      list([
        ['임대 현황', '빈 공간과 계약 기간, 주변 임대 조건을 비교합니다.'],
        ['시설 상태', '먼저 고칠 곳과 나중에 고쳐도 되는 곳을 나눕니다.'],
        ['활용 방법', '공간을 나누거나 용도를 바꿀 수 있는지 살펴봅니다.'],
        ['매각 비교', '계속 보유할 때와 매각할 때의 비용과 수입을 견줍니다.'],
      ]),
    )}
    ${section(
      '상담 순서',
      steps([
        ['자료 확인', '도면과 임대 현황, 비용 자료를 먼저 봅니다.'],
        ['현장 확인', '건물 상태와 주변 환경을 살펴봅니다.'],
        ['결과 설명', '선택할 수 있는 방법을 비용과 기간으로 비교합니다.'],
      ]),
    )}
    <h2 class="support-form-title">상담 신청</h2>
    ${formHtml(definition, esc)}`;
  bindForm(page, definition, esc);
}

/* 정보 제공 조회. 날짜는 오늘을 기준으로 며칠 전인지 적는다. */

const CUSTOMERS = ['가상 고객 가', '가상 고객 나', '가상 고객 다'];

const PROVIDED = {
  '가상 고객 가': [
    { ago: 18, to: '가상 감정평가법인', items: '계약 번호, 부동산 소재지', purpose: '부동산 가격 평가', keep: '평가를 마친 뒤 3개월' },
    { ago: 142, to: '가상 등기 대행사', items: '계약 번호, 계약 일자', purpose: '소유권 이전 서류 작성', keep: '등기를 마친 뒤 1년' },
    { ago: 610, to: '가상 시설 점검사', items: '방문 희망일, 부동산 소재지', purpose: '현장 점검 일정 조율', keep: '점검을 마친 뒤 1개월' },
  ],
  '가상 고객 나': [
    { ago: 63, to: '가상 우편 발송사', items: '계약 번호, 우편 수령지', purpose: '계약 안내문 발송', keep: '발송을 마친 뒤 1개월' },
  ],
  '가상 고객 다': [],
};

const AFFILIATES = ['가상 자산관리사', '가상 시설관리사', '가상 임대운영사'];

const SHARED = {
  '가상 고객 가': [
    { ago: 27, to: AFFILIATES[0], items: '계약 현황, 거래 금액', purpose: '보유 자산 위험 관리', keep: '제공한 날부터 1개월' },
    { ago: 205, to: AFFILIATES[2], items: '계약 기간, 임대 면적', purpose: '임대 현황 통합 관리', keep: '제공한 날부터 1개월' },
  ],
  '가상 고객 나': [
    { ago: 88, to: AFFILIATES[1], items: '시설 점검 이력', purpose: '시설 안전 관리', keep: '제공한 날부터 1개월' },
    { ago: 430, to: AFFILIATES[0], items: '계약 현황', purpose: '보유 자산 위험 관리', keep: '제공한 날부터 1개월' },
  ],
  '가상 고객 다': [],
};

function lookup(page, { esc }, { intro, records, affiliates, facts }) {
  const today = demoStore.today();
  const oldest = dayFrom(today, -1095);
  const definition = {
    notice: '실제 고객 정보를 조회하지 않으며 본인 확인도 하지 않습니다. 가상 고객을 골라 결과를 확인해 주세요.',
    submit: '내역 조회',
    fields: [
      { name: 'customer', label: '가상 고객', type: 'choice', options: CUSTOMERS, missing: '가상 고객을 골라 주세요.' },
      ...(affiliates ? [{ name: 'company', label: '받은 회사', type: 'select', options: affiliates, optional: true, placeholder: '전체 회사' }] : []),
      {
        name: 'period',
        label: '조회 기간',
        type: 'period',
        from: oldest,
        to: today,
        initial: [dayFrom(today, -365), today],
        ranges: [['3개월', 91], ['1년', 365], ['3년', 1095]],
        missing: '시작일과 종료일을 모두 골라 주세요.',
        hint: '최근 3년까지 조회할 수 있습니다.',
        check: ([start, end]) => {
          if (start > end) return '시작일이 종료일보다 늦습니다.';
          if (end > today) return '종료일은 오늘까지 고를 수 있습니다.';
          return start < oldest ? `시작일은 ${dots(oldest)}부터 고를 수 있습니다.` : '';
        },
      },
      agreement('가상 자료임을 확인했습니다.'),
    ],
    lookup: ({ customer, company, period: [start, end] }) => {
      const found = records[customer]
        .map((record) => ({ ...record, day: dayFrom(today, -record.ago) }))
        .filter((record) => record.day >= start && record.day <= end && (!company || record.to === company));
      return `<h2 id="support-result-title">${customer} 조회 결과 ${found.length}건</h2>
        <p>${dots(start)} ~ ${dots(end)}${company ? `, ${company}` : ''} · 가상 내역</p>
        ${
          found.length
            ? `<ol class="support-records">${found
                .map(
                  (record) => `<li><h3>${record.to}</h3>${list([
                    ['제공일', `<time datetime="${record.day}">${dots(record.day)}</time>`],
                    ['제공 항목', record.items],
                    ['이용 목적', record.purpose],
                    ['보유 기간', record.keep],
                  ])}</li>`,
                )
                .join('')}</ol>`
            : '<p class="support-empty">이 조건으로 제공한 내역이 없습니다.</p>'
        }`;
    },
  };
  page.innerHTML = `<p class="support-intro">${intro}</p>${formHtml(definition, esc)}${section('조회 안내', bullets(facts))}`;
  bindForm(page, definition, esc);
}

const provisionCheck = (page, context) =>
  lookup(page, context, {
    intro: '고객 정보를 외부 업체에 제공한 날짜와 항목, 목적을 확인하는 화면입니다.',
    records: PROVIDED,
    facts: [
      '계약과 서류 처리를 위해 외부 업체에 제공한 내역을 보여 줍니다.',
      '보유 기간이 끝난 정보는 받은 업체에서 지우는 것을 기준으로 합니다.',
      '계열사에 제공한 내역은 <a href="?view=customer-support/group-check">계열사 내역</a>에서 확인합니다.',
    ],
  });

const groupCheck = (page, context) =>
  lookup(page, context, {
    intro: '고객 정보를 계열사에 제공한 날짜와 항목, 목적을 확인하는 화면입니다.',
    records: SHARED,
    affiliates: AFFILIATES,
    facts: [
      '내부 관리를 위해 계열사에 제공한 내역을 보여 줍니다.',
      '상품 안내나 판매 목적의 제공은 이 내역에 넣지 않습니다.',
      '외부 업체에 제공한 내역은 <a href="?view=customer-support/provision-check">외부 업체 내역</a>에서 확인합니다.',
    ],
  });

const VIEWS = {
  'customer-support/faq': faq,
  'customer-support/protection': protection,
  'customer-support/inquiry': inquiry,
  'customer-support/asset-guardian': guardian,
  'customer-support/asset-guardian-write': guardianWrite,
  'customer-support/provision-check': provisionCheck,
  'customer-support/group-check': groupCheck,
  'biz-guide/value-plus': consulting,
};

export function support({ root, view, params, data, esc }) {
  root.innerHTML = '<div class="support"></div>';
  VIEWS[view](root.firstElementChild, { params, data, esc });
}
