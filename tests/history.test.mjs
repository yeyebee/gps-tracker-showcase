import test from 'node:test';
import assert from 'node:assert/strict';
import { collectHistory } from '../src/domain/historyPager.js';
import { isLocationRead, retryAfterMs } from '../src/domain/locationRetry.js';

test('a second history page cannot repeat the same cursor and present a partial day', async () => {
  const fetchPage = async () => ({items:[],has_more:true,next_cursor:'next'});
  await assert.rejects(collectHistory(fetchPage),/진행되지/);
});

test('cancelling while a page is in flight discards the result', async () => {
  const controller = new AbortController();
  const fetchPage = async () => {
    controller.abort();
    return {items:[],has_more:false,next_cursor:null};
  };
  await assert.rejects(collectHistory(fetchPage,{signal:controller.signal}),{name:'AbortError'});
});

test('read retries honor Retry-After and exclude writes', () => {
  const resource='/devices/1/locations/page';
  assert.ok(isLocationRead('GET',resource));
  assert.equal(isLocationRead('POST',resource),false);
  assert.equal(retryAfterMs('3'),3000);
});
