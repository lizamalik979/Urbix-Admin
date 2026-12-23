import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bucketLabel,
  compactNumber,
  hourLabel,
  parseRange,
  pctChange,
  peakIndex,
  rate,
} from './marketingReport';

describe('number helpers', () => {
  test('pctChange', () => {
    assert.equal(pctChange(150, 100), 50);
    assert.equal(pctChange(50, 100), -50);
    assert.equal(pctChange(0, 0), 0);
    assert.equal(pctChange(10, 0), null);
    assert.equal(pctChange(10, null), null);
  });

  test('rate and compactNumber', () => {
    assert.equal(rate(1, 3), 33.3);
    assert.equal(rate(1, 0), 0);
    assert.equal(compactNumber(999), '999');
    assert.equal(compactNumber(12_900), '12.9K');
    assert.equal(compactNumber(420_000), '4.2L');
    assert.equal(compactNumber(13_000_000), '1.3Cr');
  });

  test('labels', () => {
    assert.equal(bucketLabel('2026-12-14', 'day'), '14 Dec');
    assert.equal(bucketLabel('2026-12-14', 'week', true), 'Week of 14 Dec');
    assert.equal(bucketLabel('2026-01', 'month'), 'Jan ’26');
    assert.equal(bucketLabel('2026-02', 'month', true), 'Feb 2026');
    assert.equal(hourLabel(0), '12 am');
    assert.equal(hourLabel(20), '8 pm');
    assert.equal(parseRange('90d'), '90d');
    assert.equal(parseRange('bogus'), '30d');
  });

  test('peakIndex', () => {
    assert.equal(peakIndex([0, 3, 5, 5]), 2);
    assert.equal(peakIndex([0, 0]), -1);
  });
});
