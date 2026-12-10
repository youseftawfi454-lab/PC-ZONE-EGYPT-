import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CUSTOMER_ONLINE_TTL_MS,
  isCustomerOnline,
  matchesChatTimeRange,
} from './chatLogic.ts';

test('matchesChatTimeRange filters today, month, year, and older_than_year accurately', () => {
  const now = new Date('2026-12-09T12:00:00Z').getTime();
  const twoHoursAgo = new Date(now - 2 * 60 * 60 * 1000).toISOString();
  const tenDaysAgo = new Date(now - 10 * 24 * 60 * 60 * 1000).toISOString();
  const ninetyDaysAgo = new Date(now - 90 * 24 * 60 * 60 * 1000).toISOString();
  const fourHundredDaysAgo = new Date(now - 400 * 24 * 60 * 60 * 1000).toISOString();

  assert.equal(matchesChatTimeRange(twoHoursAgo, 'today', now), true);
  assert.equal(matchesChatTimeRange(tenDaysAgo, 'today', now), false);

  assert.equal(matchesChatTimeRange(twoHoursAgo, 'month', now), true);
  assert.equal(matchesChatTimeRange(tenDaysAgo, 'month', now), true);
  assert.equal(matchesChatTimeRange(ninetyDaysAgo, 'month', now), false);

  assert.equal(matchesChatTimeRange(ninetyDaysAgo, 'year', now), true);
  assert.equal(matchesChatTimeRange(fourHundredDaysAgo, 'year', now), false);

  assert.equal(matchesChatTimeRange(fourHundredDaysAgo, 'older_than_year', now), true);
  assert.equal(matchesChatTimeRange(ninetyDaysAgo, 'older_than_year', now), false);
  assert.equal(matchesChatTimeRange(fourHundredDaysAgo, 'all', now), true);
});

test('isCustomerOnline evaluates active flag and heartbeat TTL cleanly', () => {
  const now = new Date('2026-12-09T12:00:00Z').getTime();

  assert.equal(
    isCustomerOnline(
      {
        customer_is_online: true,
        customer_last_seen_at: new Date(now - 5000).toISOString(),
      },
      now
    ),
    true
  );

  assert.equal(
    isCustomerOnline(
      {
        customer_is_online: false,
        customer_last_seen_at: new Date(now - 2000).toISOString(),
      },
      now
    ),
    false
  );

  assert.equal(
    isCustomerOnline(
      {
        customer_is_online: true,
        customer_last_seen_at: new Date(now - (CUSTOMER_ONLINE_TTL_MS + 5000)).toISOString(),
      },
      now
    ),
    false
  );
});
