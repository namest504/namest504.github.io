// 마이페이지, 계정, 알림, 로그인 화면. 인물, 연락처, IP는 모두 가상이다.
import { ask, editor, esc, go, href, list, missing, notify, openForm, options } from './ui.js';

const ROLES = { ROOT: '최고 관리자', SUPER_ADMIN: '관리자', ADMIN: '일반 관리자' };
const GRANTABLE = ['ROOT', 'SUPER_ADMIN'].map((key) => [key, ROLES[key]]);
const MENUS = {
  COMPANY_NEWS: '회사소식', MANAGEMENT_DISCLOSURE: '경영공시', OCCASIONAL_DISCLOSURE: '수시공시',
  GOVERNANCE_DISCLOSURE: '지배구조법공시', ETC_DISCLOSURE: '기타공시', DISPOSAL_AUCTION: '매각 및 공매 물건',
  INQUIRY: '고객 문의', ASSET_KEEPER: '익명 제보', NOTIFICATION: '알림 설정', POPUP: '팝업', BANNER: '배너',
  FAQ: 'FAQ', TERMS: '약관', ACCOUNT_MANAGE: '계정 관리', ACCOUNT_LOG: '계정 로그',
};
const STATUSES = { ACTIVE: '사용', INACTIVE: '중지' };
const PHONES = Array.from({ length: 12 }, (_, i) => `010-****-${String(i + 1).padStart(4, '0')}`);
const IPS = ['', '192.0.2.xxx', '198.51.100.xxx', '192.0.2.xxx / 198.51.100.xxx'];
const LOG_IP = '192.0.2.***';

const profile = (number, name) => ({
  name,
  identifier: `DEMO-${String(number).padStart(2, '0')}`,
  email: `demo-${String(number).padStart(2, '0')}@example.invalid`,
  phone: PHONES[number - 1],
});
const PRESETS = ['F', 'G', 'H', 'J', 'K', 'L'].map((letter, i) => profile(i + 7, `시연 담당 ${letter}`));

function samplePeople() {
  const person = (id, name, role, authorities, createdAt, rest) => ({
    id, ...profile(id, name), role, authorities, createdAt,
    allowedIps: IPS[1], status: 'ACTIVE', assetKeeper: false, inquiry: false, ...rest,
  });
  return [
    person(1, '시연 관리자', 'ROOT', Object.keys(MENUS), '2025-06-02 09:00', { assetKeeper: true, inquiry: true }),
    person(2, '시연 담당 A', 'SUPER_ADMIN', Object.keys(MENUS).slice(0, 5), '2025-06-09 10:20'),
    person(3, '시연 담당 B', 'SUPER_ADMIN', ['DISPOSAL_AUCTION', 'POPUP', 'BANNER'], '2025-07-14 14:05'),
    person(4, '시연 담당 C', 'SUPER_ADMIN', ['INQUIRY', 'NOTIFICATION', 'FAQ'], '2025-08-21 11:32', { inquiry: true }),
    person(5, '시연 담당 D', 'SUPER_ADMIN', ['ASSET_KEEPER', 'TERMS'], '2025-09-03 16:48', { assetKeeper: true, allowedIps: IPS[3] }),
    person(6, '시연 담당 E', 'ADMIN', ['FAQ'], '2025-10-17 13:10', { status: 'INACTIVE', allowedIps: '' }),
  ];
}

const SAMPLE_LOGS = [
  ['2026-12-18 17:42', '시연 담당 D', '익명 제보 목록 조회'],
  ['2026-12-18 15:18', '시연 담당 C', '고객 문의 상세 조회'],
  ['2026-12-18 15:16', '시연 담당 C', '로그인'],
  ['2026-12-17 11:07', '시연 담당 B', '매각 및 공매 물건 목록 조회'],
  ['2026-12-17 11:05', '시연 담당 B', '로그인'],
  ['2026-12-16 09:31', '시연 관리자', '계정 목록 조회'],
  ['2026-12-16 09:30', '시연 관리자', '로그인'],
  ['2026-12-15 14:22', '시연 담당 A', '경영공시 상세 조회'],
  ['2026-12-15 14:20', '시연 담당 A', '로그인'],
].map(([at, actor, message]) => ({ at, actor, message }));

const menuNames = (keys) => keys.map((key) => MENUS[key]).join(', ');
const ipEntries = IPS.map((ip) => [ip, ip || '제한 없음']);

const selectField = (name, label, entries, selected) =>
  `<label class="field wide">${label}<select class="form-select" name="${name}">${options(entries, selected)}</select></label>`;
const menuField = (selected) => `<fieldset class="field wide"><legend>접속 가능 메뉴</legend><div class="check-grid">
  ${Object.entries(MENUS).map(([key, label]) => `<label><input class="form-check-input" type="checkbox" name="authorities" value="${key}"${selected.includes(key) ? ' checked' : ''}> ${label}</label>`).join('')}
</div></fieldset>`;
const lockedField = (label) =>
  `<label class="field wide">${label}<input class="form-control" placeholder="입력할 수 없습니다" disabled></label>`;
const needMenu = (values) => (values.has('authorities') ? '' : '메뉴를 하나 이상 선택하세요.');

/** 마이페이지와 계정 상세가 함께 쓰는 정보 표. */
function renderProfile(ctx, person, own) {
  const { root, data, commit } = ctx;
  const update = (patch, message) =>
    commit('people', data.people.map((row) => (row === person ? { ...row, ...patch } : row)), `${message}: ${person.name}`);
  const edits = {
    phone: {
      title: '휴대전화 번호 변경',
      hint: '가려진 가상 번호 중에서 고릅니다.',
      body: () => selectField('phone', '휴대전화 번호', PHONES.map((phone) => [phone, phone]), person.phone),
    },
    role: { title: '권한 변경', body: () => selectField('role', '권한', person.role === 'ADMIN' ? [['ADMIN', ROLES.ADMIN], ...GRANTABLE] : GRANTABLE, person.role) },
    authorities: { title: '접속 가능 메뉴 변경', body: () => menuField(person.authorities), check: needMenu },
    allowedIps: { title: '접속 가능 IP 변경', hint: '문서 예시용 가상 IP입니다.', body: () => selectField('allowedIps', '접속 가능 IP', ipEntries, person.allowedIps) },
    status: { title: '계정 상태 변경', body: () => selectField('status', '계정 상태', Object.entries(STATUSES), person.status) },
  };
  const rows = [
    ['성명', person.name], ['사번', person.identifier], ['이메일', person.email],
    ['휴대전화 번호', person.phone, 'phone'],
    ['권한', ROLES[person.role], !own && 'role'],
    ['접속 가능 메뉴', menuNames(person.authorities), !own && 'authorities'],
    ...(own ? [] : [
      ['접속 가능 IP', person.allowedIps || '제한 없음', 'allowedIps'],
      ['계정 상태', STATUSES[person.status], 'status'],
      ['등록일', person.createdAt],
    ]),
  ];
  root.innerHTML = `<div class="stack">
    ${own ? '' : `<div><a class="btn btn-outline-secondary" href="${href('account')}"><i class="bi bi-arrow-left"></i> 목록</a></div>`}
    <section class="panel">
      <dl class="profile">${rows.map(([label, value, key]) => `<div><dt>${label}</dt><dd>${esc(value)}</dd>
        ${key ? `<button type="button" class="btn btn-sm btn-outline-secondary" data-change="${key}" aria-label="${label} 변경">변경</button>` : ''}</div>`).join('')}</dl>
      <div class="actions">
        <button type="button" class="btn btn-outline-secondary" data-password>비밀번호 재설정</button>
        ${own || person.status === 'INACTIVE' ? '' : '<button type="button" class="btn btn-outline-danger" data-delete>계정 삭제</button>'}
      </div>
    </section>
    <p class="muted">권한과 상태를 바꿔도 실제 접속에는 영향이 없습니다.</p>
  </div>`;

  for (const button of root.querySelectorAll('[data-change]')) {
    const key = button.dataset.change;
    const { title, hint, body, check } = edits[key];
    button.onclick = () => openForm({
      title, hint, check, body: body(),
      question: '변경할까요?',
      save(values) {
        const value = key === 'authorities' ? values.getAll(key) : values.get(key);
        if (!update({ [key]: value }, title)) return false;
        render(ctx);
        root.querySelector(`[data-change="${key}"]`).focus();
        return true;
      },
    });
  }
  root.querySelector('[data-password]').onclick = () => openForm({
    title: '비밀번호 재설정',
    hint: '비밀번호는 입력하지 않습니다.',
    body: lockedField('새 비밀번호') + lockedField('새 비밀번호 확인'),
    question: '재설정 과정을 완료할까요? 실제 비밀번호는 바뀌지 않습니다.',
    save: () => ctx.save(`비밀번호 재설정: ${person.name}`),
  });
  root.querySelector('[data-delete]')?.addEventListener('click', async () => {
    if ((await ask('계정을 삭제할까요? 상태를 ‘사용’으로 바꾸면 복구됩니다.')) && update({ status: 'INACTIVE' }, '계정 삭제')) go('account');
  });
}

const allLogs = ({ data }) => [...data.logs, ...SAMPLE_LOGS].sort((a, b) => b.at.localeCompare(a.at));

function renderMyLog(ctx) {
  const logs = allLogs(ctx).filter((log) => log.actor === ctx.data.people[0].name);
  list(ctx.root, {
    rows: () => logs,
    columns: [
      ['순번', (_, n) => n, 'seq'],
      ['활동', (log) => esc(log.message), 'main'],
      ['IP', () => LOG_IP],
      ['일시', (log) => esc(log.at)],
    ],
  });
}

function renderAccountLog(ctx) {
  const people = new Map(ctx.data.people.map((person) => [person.name, person]));
  const logs = allLogs(ctx);
  list(ctx.root, {
    rows: () => logs,
    columns: [
      ['순번', (_, n) => n, 'seq'],
      ['활동', (log) => esc(log.message), 'main'],
      ['성명', (log) => esc(log.actor)],
      ['사번', (log) => esc(people.get(log.actor)?.identifier ?? '-')],
      ['권한', (log) => ROLES[people.get(log.actor)?.role] ?? '-'],
      ['IP', () => LOG_IP],
      ['일시', (log) => esc(log.at)],
    ],
    search: [['성명', (log) => log.actor], ['이메일', (log) => people.get(log.actor)?.email ?? '']],
  });
}

function renderAccounts({ root, data }) {
  list(root, {
    rows: () => data.people.toReversed(),
    columns: [
      ['성명', (person) => `<a href="${href(`account/${person.id}`)}">${esc(person.name)}</a>`, 'main'],
      ['사번', (person) => esc(person.identifier)],
      ['상태', (person) => STATUSES[person.status]],
      ['권한', (person) => ROLES[person.role]],
      ['접속 가능 메뉴', (person) => menuNames(person.authorities), 'wrap'],
      ['등록일', (person) => esc(person.createdAt)],
    ],
    search: [['성명', (person) => person.name]],
    filters: [{ label: '권한 전체', options: Object.entries(ROLES), value: (person) => person.role }],
    actions: `<a class="btn btn-primary" href="${href('account/write')}">계정 추가</a>`,
    onRow: (person) => go(`account/${person.id}`),
  });
}

function renderAccountForm({ root, data, commit }) {
  const used = new Set(data.people.map((person) => person.identifier));
  const presets = PRESETS.filter((preset) => !used.has(preset.identifier));
  if (!presets.length) return missing(root, '준비한 가상 인물을 모두 등록했습니다.', href('account'));
  const readonly = (name, label) => `<label class="field">${label}<input class="form-control" data-fill="${name}" readonly></label>`;
  const form = editor(root, {
    title: '계정 추가',
    back: ['account'],
    body: `
      ${selectField('preset', '가상 인물', presets.map((preset) => [preset.identifier, preset.name]))}
      ${readonly('identifier', '사번')}${readonly('email', '이메일')}${readonly('phone', '휴대전화 번호')}
      ${selectField('role', '권한', GRANTABLE, 'SUPER_ADMIN')}
      ${menuField([])}
      ${selectField('allowedIps', '접속 가능 IP', ipEntries, '')}`,
    check: needMenu,
    save(values) {
      const preset = selected();
      const person = {
        id: Math.max(...data.people.map((row) => row.id)) + 1,
        ...preset,
        role: values.get('role'),
        authorities: values.getAll('authorities'),
        allowedIps: values.get('allowedIps'),
        status: 'ACTIVE',
        createdAt: new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).slice(0, 16),
        assetKeeper: false,
        inquiry: false,
      };
      return commit('people', [...data.people, person], `계정 추가: ${preset.name}`);
    },
  });
  const selected = () => presets.find((preset) => preset.identifier === form.elements.preset.value);
  const fill = () => {
    for (const input of form.querySelectorAll('[data-fill]')) input.value = selected()[input.dataset.fill];
  };
  form.elements.preset.onchange = fill;
  fill();
}

function renderNotifications({ root, data, commit }) {
  const channels = { assetKeeper: '익명 제보 알림', inquiry: '고객 문의 알림' };
  const toggle = (person, key) => `<label class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch"
    data-person="${person.id}" data-channel="${key}" aria-label="${esc(person.name)} ${channels[key]}"${person[key] ? ' checked' : ''}></label>`;
  list(root, {
    rows: () => data.people.toReversed(),
    columns: [
      ['성명', (person) => esc(person.name), 'main'],
      ['사번', (person) => esc(person.identifier)],
      ['권한', (person) => ROLES[person.role]],
      ...Object.entries(channels).map(([key, label]) => [label, (person) => toggle(person, key)]),
    ],
    search: [['성명', (person) => person.name]],
    actions: '<span class="muted">실제 알림은 보내지 않습니다.</span>',
    afterRender(tbody) {
      tbody.onchange = ({ target }) => {
        const { person: id, channel } = target.dataset;
        const { name } = data.people.find((row) => row.id === Number(id));
        const next = data.people.map((row) => (row.id === Number(id) ? { ...row, [channel]: target.checked } : row));
        if (!commit('people', next, `${channels[channel]} ${target.checked ? '켜기' : '끄기'}: ${name}`)) target.checked = !target.checked;
      };
    },
  });
}

const LOGIN_STATES = {
  error: ['로그인 실패', '사번, 비밀번호, 인증번호를 다시 확인하세요.'],
  inactive: ['중지된 계정', '사용이 중지된 계정입니다. 담당자에게 문의하세요.'],
  locked: ['잠긴 계정', '로그인을 여러 번 실패해 계정이 잠겼습니다.'],
  ip: ['허용되지 않은 IP', '이 IP에서는 접속할 수 없습니다.'],
  expired: ['접속 만료', '접속 시간이 지났습니다. 다시 로그인하세요.'],
  duplicate: ['중복 로그인', '다른 기기에서 이미 로그인했습니다.'],
  logout: ['로그아웃', '로그아웃했습니다.'],
};
const PASSWORD_STATES = {
  keep: ['60일 경과', '비밀번호를 바꾼 지 60일이 지났습니다.'],
  dormant: ['30일 미접속', '30일 넘게 접속하지 않았습니다. 비밀번호를 바꾸세요.'],
  mismatch: ['비밀번호 불일치', '두 비밀번호가 서로 다릅니다.'],
};

function authPage({ root, view, params }, states, content) {
  const state = params.get('state');
  const current = Object.hasOwn(states, state) ? state : '';
  const link = (key, label) => `<a href="${esc(href(view, { state: key }))}"${key === current ? ' aria-current="page"' : ''}>${label}</a>`;
  root.innerHTML = `<div class="login-screen">
    <form class="panel stack">
      ${content}
      ${current && `<p class="alert ${current === 'logout' ? 'alert-success' : 'alert-danger'}" role="alert">${states[current][1]}</p>`}
      <button type="submit" class="btn btn-primary">${view === 'login' ? '로그인' : '저장하고 로그인'}</button>
      <p class="muted">화면만 확인할 수 있습니다. 로그인 정보는 받지 않습니다.</p>
    </form>
    <nav class="choice-tabs" aria-label="상태별 화면">${link('', '기본')}${Object.entries(states).map(([key, [label]]) => link(key, label)).join('')}</nav>
  </div>`;
  return root.querySelector('form');
}

function renderLogin(ctx) {
  const person = ctx.data.people[0];
  const form = authPage(ctx, LOGIN_STATES, `
    <h2>관리자 로그인</h2>
    <label class="field">사번<input class="form-control" value="${esc(`${person.identifier} · ${person.name}`)}" disabled></label>
    ${lockedField('비밀번호')}
    <div class="field">인증번호<div class="code-row"><input class="form-control" data-code aria-label="인증번호" placeholder="발송을 누르세요" disabled>
      <button type="button" class="btn btn-outline-primary" data-send>발송</button></div></div>`);
  const code = form.querySelector('[data-code]');
  form.querySelector('[data-send]').onclick = () => {
    code.value = '확인 완료';
    notify('실제 메시지는 보내지 않았습니다.');
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!code.value) return notify('인증번호 발송을 먼저 누르세요.');
    if (person.status === 'INACTIVE') return go('login', { state: 'inactive' });
    if (ctx.save('로그인')) go('mypage');
  };
}

function renderPassword(ctx, title, states) {
  authPage(ctx, states, `<h2>${title}</h2>${lockedField('새 비밀번호')}${lockedField('새 비밀번호 확인')}
    <p class="muted">영문 대·소문자, 숫자, 특수문자를 섞어 8자 이상</p>`).onsubmit = async (event) => {
    event.preventDefault();
    if ((await ask('비밀번호 변경을 완료할까요? 실제 비밀번호는 바뀌지 않습니다.')) && ctx.save('비밀번호 변경 후 로그인')) go('mypage');
  };
}

const views = {
  mypage: (ctx) => renderProfile(ctx, ctx.data.people[0], true),
  'mypage/log': renderMyLog,
  account: renderAccounts,
  'account/write': renderAccountForm,
  'account/log': renderAccountLog,
  notification: renderNotifications,
  login: renderLogin,
  'login/change-password': (ctx) => renderPassword(ctx, '첫 접속 비밀번호 변경', PASSWORD_STATES),
  'login/temp-password': (ctx) => renderPassword(ctx, '임시 비밀번호 변경', { mismatch: PASSWORD_STATES.mismatch }),
};

export function render(ctx) {
  const { view, id, root, data } = ctx;
  data.people ??= samplePeople();
  if (id === null) return views[view](ctx);
  const person = data.people.find((row) => row.id === id);
  if (person) renderProfile(ctx, person, false);
  else missing(root, '계정이 없습니다.', href('account'));
}
