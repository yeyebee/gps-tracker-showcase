import { summarizeMonthlyTrips } from '../src/domain/monthlySummary.js';

// Invented grid paths, identities, times and distances. No geographic coordinates.
const day = '2025-06-12T';
const time = hhmm => day + hhmm + ':00+09:00';
const base = { asset: 'V-01', allocation_status: 'assigned' };
export const trips = [
  {...base, id: 'A1', person: 'A', label: '거점 A → 거점 B', started_at: time('09:00'), ended_at: time('09:24'), distance_m: 3200, annotation: {purpose: 'business'}, path: '50,180 115,180 115,132 215,132 215,100 370,100 370,63 468,63'},
  {...base, id: 'B1', person: 'B', label: '거점 B → 거점 C', started_at: time('10:10'), ended_at: time('10:26'), distance_m: 1800, annotation: {purpose: 'commute'}, path: '468,63 504,63 504,160 438,160 438,205 354,205'},
  {...base, id: 'A2', person: 'A', label: '거점 A 출발', started_at: time('11:05'), ended_at: null, distance_m: 650, annotation: {purpose: 'business'}, path: '50,180 50,225 140,225'}
];
export const assignments = [
  {asset:'V-01', person:'A', from:time('08:00'), until:time('10:00'), confirmed:true},
  {asset:'V-01', person:'B', from:time('10:00'), until:time('11:00'), confirmed:false},
  {asset:'V-01', person:'A', from:time('11:00'), until:time('12:00'), confirmed:true}
];

// An illustrative whole-trip rule. The service also works on sub-trip intervals.
export function canProvide(trip, spans, withdrawn = false) {
  if (withdrawn || !trip.ended_at) return false;
  const start = Date.parse(trip.started_at), end = Date.parse(trip.ended_at);
  return end > start && spans.some(span => span.confirmed && span.person === trip.person
    && span.asset === trip.asset && Date.parse(span.from) <= start && end < Date.parse(span.until));
}
export function scenario(scope = 'fleet', withdrawn = false) {
  const allowed = trips.filter(trip => canProvide(trip, assignments, withdrawn));
  const rows = scope === 'recipient' ? allowed : trips;
  return { rows, summary: summarizeMonthlyTrips(rows), allowedCount: allowed.length };
}
