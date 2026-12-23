import { scenario, canProvide, assignments } from './scenario.js';
import { tripTimeRange } from '../src/domain/tripQuality.js';
import { monthlyDistance } from '../src/domain/monthlySummary.js';

const el = id => document.getElementById(id);
const palette = { A1: '#007961', B1: '#365fbb', A2: '#b45b1e' };
const endpoints = { A1: ['A', 'B'], B1: ['B', 'C'], A2: ['A', null] };
const player = el('play');
const seek = el('seek');
const durationMs = 10000;
let scope = 'fleet';
let rows = [];
let active = null;
let frame = null;

function svg(parent, type, attrs) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', type);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  parent.append(node);
  return node;
}

function drawRoutes() {
  el('routes').replaceChildren();
  el('places').replaceChildren();
  const marks = new Map();
  for (const trip of rows) {
    const trail = svg(el('routes'), 'g', { id: 'route-' + trip.id });
    const attrs = { points: trip.path };
    if (!trip.ended_at) attrs['stroke-dasharray'] = '6 5';
    svg(trail, 'polyline', { ...attrs, stroke: 'white', 'stroke-width': 7 });
    svg(trail, 'polyline', { ...attrs, stroke: palette[trip.id], 'stroke-width': 4 });
    const points = trip.path.split(' ');
    endpoints[trip.id].forEach((label, i) => {
      const [x, y] = (i ? points.at(-1) : points[0]).split(',').map(Number);
      if (label) marks.set(label, { x, y });
      else svg(trail, 'circle', { cx: x, cy: y, r: 4, fill: 'white', stroke: palette[trip.id], 'stroke-width': 2 });
    });
  }
  for (const [label, { x, y }] of marks) {
    const mark = svg(el('places'), 'g', { transform: 'translate(' + x + ' ' + y + ')' });
    svg(mark, 'circle', { r: 11, fill: '#193a43', stroke: 'white', 'stroke-width': 2 });
    svg(mark, 'text', { y: 4 }).textContent = label;
  }
  el('empty-map').hidden = rows.length > 0;
}

function position(value) {
  seek.value = value;
  const trip = active ?? rows[0];
  let time = '—';
  if (trip) {
    if (trip.ended_at) {
      const start = Date.parse(trip.started_at);
      const instant = start + value * (Date.parse(trip.ended_at) - start);
      time = new Date(instant + 9 * 3600000).toISOString().slice(11, 16);
    } else {
      time = Math.round(value * 100) + '%';
    }
  }
  el('clock').textContent = time;
  seek.setAttribute('aria-valuetext', time);
  if (!active) {
    el('vehicle').removeAttribute('transform');
    return;
  }
  const path = el('route-' + active.id).firstElementChild;
  const length = path.getTotalLength();
  const point = path.getPointAtLength(value * length);
  const near = path.getPointAtLength(value * length + (value < 1 ? 0.1 : -0.1));
  const sign = value < 1 ? 1 : -1;
  const angle = Math.atan2((near.y - point.y) * sign, (near.x - point.x) * sign) * 180 / Math.PI + 90;
  el('vehicle').setAttribute('transform', 'translate(' + point.x + ' ' + point.y + ') rotate(' + angle + ')');
}

function pause() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
  player.setAttribute('aria-label', '경로 재생');
  player.querySelector('span').textContent = '재생';
  el('play-icon').setAttribute('d', 'M4 2 14 8 4 14Z');
}

function select(trip) {
  pause();
  active = trip;
  for (const row of rows) {
    el('route-' + row.id).classList.toggle('dim', !!trip && trip !== row);
    el('trip-' + row.id).setAttribute('aria-pressed', String(trip === row));
  }
  el('vehicle').setAttribute('visibility', trip ? 'visible' : 'hidden');
  el('reset').disabled = !trip;
  position(0);
}

player.addEventListener('click', () => {
  if (frame !== null) return pause();
  if (!rows.length) return;
  if (!active) select(rows[0]);
  const initial = seek.valueAsNumber === 1 ? 0 : seek.valueAsNumber;
  const start = performance.now() - initial * durationMs;
  function tick(now) {
    const value = Math.max(0, Math.min(1, (now - start) / durationMs));
    position(value);
    if (value >= 1) pause();
    else frame = requestAnimationFrame(tick);
  }
  player.setAttribute('aria-label', '경로 일시정지');
  player.querySelector('span').textContent = '일시정지';
  el('play-icon').setAttribute('d', 'M3 2h4v12H3zm6 0h4v12H9z');
  frame = requestAnimationFrame(tick);
});
seek.addEventListener('input', () => {
  const next = seek.valueAsNumber;
  pause();
  if (!active && rows.length) select(rows[0]);
  position(next);
});
el('reset').addEventListener('click', () => select(null));
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function addTrip(trip, withdrawn) {
  const li = document.createElement('li');
  const button = document.createElement('button');
  button.className = 'trip';
  button.id = 'trip-' + trip.id;
  const title = document.createElement('b');
  const dot = document.createElement('i');
  dot.style.backgroundColor = palette[trip.id];
  title.append(dot, trip.label);
  const distance = document.createElement('strong');
  distance.textContent = trip.ended_at ? trip.distance_m / 1000 + ' km' : '—';
  const detail = document.createElement('small');
  detail.textContent = '운전자 ' + trip.person + ' · ' + tripTimeRange(trip);
  const badge = document.createElement('span');
  const allowed = canProvide(trip, assignments, withdrawn);
  badge.textContent = allowed ? '제공 가능' : !trip.ended_at ? '집계 제외' :
    canProvide(trip, assignments) ? '동의 철회' : '배정 미확인';
  badge.className = allowed ? 'allowed' : 'pending';
  button.append(title, distance, detail, badge);
  button.addEventListener('click', () => select(active === trip ? null : trip));
  li.append(button);
  el('logs').append(li);
}

function render() {
  const withdrawn = el('withdraw').checked;
  const view = scenario(scope, withdrawn);
  rows = view.rows;
  const { summary, allowedCount } = view;
  for (const key of ['fleet', 'recipient']) el(key).setAttribute('aria-pressed', String(key === scope));
  el('count').textContent = rows.length + '건';
  el('distance').textContent = summary.includedCount ? monthlyDistance(summary.totalKm, summary.includedCount) + ' km' : '—';
  el('eligible').textContent = allowedCount + '건';
  el('logs').replaceChildren();
  for (const trip of rows) addTrip(trip, withdrawn);
  if (!rows.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = '제공할 운행이 없습니다.';
    el('logs').append(li);
  }
  el('rule').textContent = withdrawn ? '운전자 A가 동의를 철회해 제3자에게 제공할 수 있는 운행이 없습니다.' :
    scope === 'recipient' ? '운전자 배정과 동의가 확인되고 종료 시각이 있는 운행만 표시합니다.' :
      '운전자 B의 기록은 거리에 포함되지만 배정이 확인되지 않아 제3자에게 제공할 수 없습니다.';
  player.disabled = seek.disabled = !rows.length;
  drawRoutes();
  select(null);
  el('snapshot').textContent = JSON.stringify({
    scope,
    confirmedKm: summary.includedCount ? summary.totalKm : null,
    eligibleCount: allowedCount,
    trips: rows.map(trip => ({
      id: trip.id, vehicle: trip.asset, driver: trip.person,
      startedAt: trip.started_at, endedAt: trip.ended_at,
      confirmedMeters: trip.ended_at ? trip.distance_m : null,
      canProvide: canProvide(trip, assignments, withdrawn),
    })),
  }, null, 2);
}

for (const key of ['fleet', 'recipient']) el(key).addEventListener('click', () => {
  scope = key;
  render();
});
el('withdraw').addEventListener('change', render);
render();
