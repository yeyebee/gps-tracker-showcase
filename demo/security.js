import { samples, mask, newKey, seal, readField } from '../src/security/fields.js';

const el = id => document.getElementById(id);
const views = [...document.querySelectorAll('[data-view]')];
const buttons = [...document.querySelectorAll('button')];
let key, packets = [], values = [], round = 0, view = 'masked', busy = false, opened = false;

function report(message, kind = '') {
  el('status').textContent = message;
  el('status').parentElement.dataset.kind = kind;
}

function updateDetails() {
  const i = Number(el('field').value);
  el('slot').textContent = samples[i].slot;
  el('iv').textContent = packets[i]?.iv ?? '—';
  el('packet').textContent = packets[i]?.ciphertext ?? '—';
}

function render() {
  const rows = samples.map((sample, i) => {
    const tr = document.createElement('tr');
    const cell = (label, text, type) => {
      const td = document.createElement(type === 'name' ? 'th' : 'td');
      td.dataset.label = label;
      td.className = type;
      td.textContent = text;
      if (type === 'name') td.scope = 'row';
      tr.append(td);
      return td;
    };
    const name = cell('', sample.label, 'name');
    const alias = document.createElement('small');
    alias.textContent = sample.slot;
    name.append(alias);
    cell('원본', el('mask').checked ? mask(sample.value, sample.visible) : sample.value, 'input');
    const c = packets[i]?.ciphertext;
    cell('암호문', c ? c.slice(0, 10) + '…' + c.slice(-8) : '—', 'cipher');
    const hidden = view === 'denied';
    cell('조회', hidden ? '접근 차단' : values[i] ?? '복호화 대기',
      hidden ? 'blocked' : opened ? 'output' : 'waiting');
    return tr;
  });
  el('records').replaceChildren(...rows);
  el('round').textContent = round ? '저장 ' + round + '회' : '준비 중';
  for (const button of views) button.setAttribute('aria-pressed', String(button.dataset.view === view));
  for (const button of buttons) button.disabled = busy || !round;
  el('decrypt').disabled ||= view === 'denied';
  el('check').disabled ||= view === 'denied';
  updateDetails();
}

async function run(action) {
  if (busy) return;
  const focused = document.activeElement;
  busy = true;
  render();
  try {
    await action();
  } catch {
    values = [];
    opened = false;
    report('처리를 완료하지 못했습니다. 새로고침 후 다시 시도하세요.', 'error');
  } finally {
    busy = false;
    render();
    if (buttons.includes(focused) && document.activeElement === document.body) {
      focused.focus({ preventScroll: true });
    }
  }
}

async function encrypt() {
  key ??= await newKey();
  const next = await Promise.all(samples.map(sample => seal(key, sample)));
  packets = next;
  round++;
  values = [];
  opened = false;
  report(view === 'denied' ? '조회 권한이 없어 복호화를 실행하지 않습니다.' :
    round === 1 ? '5개 필드를 암호화했습니다. 복호화를 눌러 결과를 확인하세요.' :
    '같은 입력값을 새 IV로 저장했습니다. 암호문이 바뀐 것을 확인하세요.');
}

async function decrypt() {
  if (view === 'denied') return;
  values = await Promise.all(samples.map((s, i) => readField(key, s, packets[i], view)));
  opened = true;
  report(view === 'full' ? '복호화 성공 · 5개 필드의 전체 값을 표시합니다.' :
    '복호화 성공 · 조회 권한에 따라 5개 필드의 일부를 가렸습니다.', 'ok');
}

for (const button of views) button.onclick = () => run(async () => {
  const wasOpen = opened;
  view = button.dataset.view;
  values = [];
  opened = false;
  render();
  if (view === 'denied') report('조회 권한이 없어 복호화를 실행하지 않습니다.', 'denied');
  else if (wasOpen) await decrypt();
  else report('조회 권한을 변경했습니다. 복호화를 눌러 결과를 확인하세요.');
});

el('check').onclick = () => run(async () => {
  if (view === 'denied') return;
  const i = Number(el('field').value);
  const selected = samples[i];
  await readField(key, selected, packets[i], view);
  try {
    const other = { ...selected, slot: selected.slot.replace(/\/\d+\//, '/99/') };
    await readField(key, other, packets[i], view);
  } catch (error) {
    if (error.name !== 'OperationError') throw error;
    report(selected.label + ' · 원래 행에서 성공, 다른 행에서 인증 실패로 복호화가 거부됐습니다.', 'ok');
    return;
  }
  report('다른 행에서 열렸습니다. 인증 검사를 확인하세요.', 'error');
});

el('mask').onchange = render;
el('encrypt').onclick = () => run(encrypt);
el('decrypt').onclick = () => run(decrypt);
samples.forEach((sample, i) => el('field').add(new Option(sample.label, i)));
el('field').onchange = updateDetails;
if (globalThis.crypto?.subtle) run(encrypt);
else {
  render();
  report('보안 연결이 필요합니다. README에 안내된 로컬 주소 또는 HTTPS로 열어 주세요.', 'error');
}
