import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { scenario, assignments, trips, canProvide } from '../demo/scenario.js';
import { outsideBookingHours } from '../src/domain/fleetBookingHours.js';
import { serverSpeed } from '../src/domain/speed.js';
import { validateOdometerInput } from '../src/domain/tripOdometer.js';
import { qualitySummary } from '../src/domain/tripQuality.js';
import { monthlyPercentages } from '../src/domain/monthlySummary.js';
import { subjectReport, subjectScopeNote } from '../src/domain/subjectReport.js';

test('all published product modules import without third-party packages', async () => {
  const dir = new URL('../src/domain/', import.meta.url);
  for (const name of await readdir(dir)) await import(new URL(name,dir));
});
test('two closed trips total five km, unfinished trip stays visible but is excluded', () => {
  const view = scenario();
  assert.equal(view.rows.length,3); assert.equal(view.summary.totalKm,5);
  assert.equal(view.summary.excludedCount,1); assert.equal(view.allowedCount,1);
  assert.equal(qualitySummary(trips).unconfirmedMeters,650);
  assert.deepEqual(monthlyPercentages(view.summary), {business:100,other:0});
});
test('recipient sees only confirmed driver and matching vehicle', () => {
  assert.deepEqual(scenario('recipient').rows.map(t=>t.id), ['A1']);
  assert.equal(scenario('recipient').summary.totalKm,3.2);
  assert.equal(canProvide({...trips[0], asset:'V-02'},assignments),false);
  assert.equal(canProvide({...trips[0], ended_at:assignments[0].until},assignments),false);
});
test('withdrawal removes records, distance and route for the recipient', () => {
  const view = scenario('recipient',true);
  assert.deepEqual(view.rows,[]); assert.equal(view.summary.includedCount,0);
  assert.equal(view.allowedCount,0);
});
test('unmeasured odometer stays empty and cannot be reconstructed from GPS', () => {
  assert.equal(validateOdometerInput('','').distanceKm,null);
  assert.equal(validateOdometerInput('0','0').distanceKm,0);
  assert.ok(validateOdometerInput('123','122').error);
});
test('unknown speed stays unknown and stationary measured zero remains zero', () => {
  assert.equal(serverSpeed({speed_kmh:12}),null);
  assert.equal(serverSpeed({speed_kmh:0,speed_source:'server_coordinate_v1'}),0);
});
test('a reservation ending at midnight occupies the previous business day', () => {
  const hours={week_mask:1,open_minute:0,close_minute:1440};
  const start=Date.parse('2025-06-09T23:00:00+09:00'),end=start+3600000;
  assert.equal(outsideBookingHours(hours,start,end),false);
  assert.equal(outsideBookingHours(hours,start,end+1),true);
});
test('subject scope note follows the export and displayed document', () => {
  const report={warnings:[],meta:[],csvPreamble:[],footer:'합계'};
  const restricted=subjectReport(report,true);
  assert.ok(restricted.warnings.includes(subjectScopeNote));
  assert.deepEqual(restricted.csvPreamble[0],[subjectScopeNote]);
  assert.equal(report.warnings.length,0);
});
