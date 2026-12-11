import { scenario } from './scenario.js';
import { tripTimeRange } from '../src/domain/tripQuality.js';
import { monthlyDistance } from '../src/domain/monthlySummary.js';

const el = id => document.getElementById(id);
const palette = {A1:'#18766a', B1:'#3b63a2', A2:'#a66131'};
const ns = 'http://www.w3.org/2000/svg';
let scope = 'fleet';
function draw(trip) {
  const line = document.createElementNS(ns,'polyline');
  line.setAttribute('points',trip.path);
  line.setAttribute('stroke',palette[trip.id]);
  line.setAttribute('stroke-width','5');
  line.setAttribute('stroke-linejoin','round');
  line.setAttribute('fill','none');
  if (!trip.ended_at) line.setAttribute('stroke-dasharray','6 5');
  el('routes').append(line);
  const endpoints = trip.path.split(' ');
  for (const point of [endpoints[0],endpoints.at(-1)]) {
    const [x,y] = point.split(',');
    const dot = document.createElementNS(ns,'circle');
    dot.setAttribute('cx',x); dot.setAttribute('cy',y); dot.setAttribute('r','5');
    dot.setAttribute('fill','white'); dot.setAttribute('stroke',palette[trip.id]); dot.setAttribute('stroke-width','3');
    el('routes').append(dot);
  }
}
function render() {
  const {rows,summary,allowedCount} = scenario(scope,el('withdraw').checked);
  for (const key of ['fleet','recipient']) el(key).setAttribute('aria-pressed',String(key===scope));
  el('count').textContent = rows.length+'건';
  el('distance').textContent = summary.includedCount ? monthlyDistance(summary.totalKm,summary.includedCount)+' km' : '—';
  el('eligible').textContent = allowedCount+'건';
  el('routes').replaceChildren(); el('logs').replaceChildren();
  for (const trip of rows) {
    draw(trip);
    const li = document.createElement('li'), dot = document.createElement('i'), box = document.createElement('div');
    dot.style.backgroundColor = palette[trip.id];
    const title = document.createElement('b'), details = document.createElement('small');
    title.textContent = trip.label+' · 운전자 '+trip.person;
    details.textContent = tripTimeRange(trip)+(trip.ended_at ? ' · '+trip.distance_m/1000+' km' : ' · 거리 합계 제외');
    box.append(title,details); li.append(dot,box); el('logs').append(li);
  }
  if (!rows.length) {
    const li = document.createElement('li'); li.className='empty'; li.textContent='제공 조건을 충족한 운행이 없습니다.'; el('logs').append(li);
  }
  el('mapnote').textContent = scope==='fleet' ? '실선은 종료된 운행, 점선은 종료 신호가 없는 운행입니다.' : '운전자와 동의 범위가 확인된 운행만 지도와 목록에 표시합니다.';
}
for (const key of ['fleet','recipient']) el(key).addEventListener('click',()=>{scope=key;render();});
el('withdraw').addEventListener('change',render);
render();
