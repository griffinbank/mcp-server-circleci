import { describe, it, expect } from 'vitest';
import { Test } from '../../clients/schemas.js';
import {
  countByResult,
  filterByResult,
  isFailedResult,
  matchesName,
} from './testResult.js';

const test = (overrides: Partial<Test>): Test => ({
  message: '',
  run_time: 0,
  result: 'success',
  name: 'name',
  classname: 'classname',
  ...overrides,
});

describe('isFailedResult', () => {
  it('treats success and skipped as passing', () => {
    expect(isFailedResult('success')).toBe(false);
    expect(isFailedResult('skipped')).toBe(false);
    expect(isFailedResult('SUCCESS')).toBe(false);
  });

  it('treats anything else as failed, including timeout-like results', () => {
    expect(isFailedResult('failure')).toBe(true);
    expect(isFailedResult('error')).toBe(true);
    expect(isFailedResult('timeout')).toBe(true);
    expect(isFailedResult('TIMEOUT')).toBe(true);
  });
});

describe('filterByResult', () => {
  const tests = [
    test({ result: 'success', name: 'a' }),
    test({ result: 'failure', name: 'b' }),
    test({ result: 'error', name: 'c' }),
    test({ result: 'skipped', name: 'd' }),
  ];

  it('failure keeps every non-passing test', () => {
    expect(filterByResult(tests, 'failure').map((t) => t.name)).toEqual([
      'b',
      'c',
    ]);
  });

  it('success keeps passing tests', () => {
    expect(filterByResult(tests, 'success').map((t) => t.name)).toEqual([
      'a',
      'd',
    ]);
  });

  it('all keeps everything', () => {
    expect(filterByResult(tests, 'all')).toHaveLength(4);
  });
});

describe('matchesName', () => {
  const t = test({
    name: 'should compute totals',
    classname: 'BillingTest',
    file: '//services/billing:billing_test',
  });

  it('matches by name, classname or file, case-insensitively', () => {
    expect(matchesName(t, 'compute')).toBe(true);
    expect(matchesName(t, 'billingtest')).toBe(true);
    expect(matchesName(t, '//services/billing')).toBe(true);
    expect(matchesName(t, 'nope')).toBe(false);
  });

  it('does not match every test on an empty or whitespace query', () => {
    expect(matchesName(t, '')).toBe(false);
    expect(matchesName(t, '   ')).toBe(false);
  });
});

describe('countByResult', () => {
  it('counts tests by normalized result string', () => {
    const counts = countByResult([
      test({ result: 'success' }),
      test({ result: 'SUCCESS' }),
      test({ result: ' failure ' }),
    ]);
    expect(counts).toEqual({ success: 2, failure: 1 });
  });
});
