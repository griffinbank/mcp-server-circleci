import { Test } from '../../clients/schemas.js';

// The CircleCI test API has no fixed enum for `result`, so failed tests are
// classified by exclusion: anything outside this set (failure, error, a
// timed-out bazel target, ...) counts as failed.
const PASSING_RESULTS = new Set(['success', 'skipped']);

/** True when a test's `result` is anything other than passing or skipped. */
export const isFailedResult = (result: string): boolean =>
  !PASSING_RESULTS.has(result.trim().toLowerCase());

export type TestsResultFilter = 'failure' | 'success' | 'all';

/**
 * Keep tests matching the result filter: `failure` = any non-passing test,
 * `success` = passing only, `all` = no filtering.
 */
export const filterByResult = (
  tests: Test[],
  filter: TestsResultFilter,
): Test[] => {
  if (filter === 'all') return tests;
  if (filter === 'success')
    return tests.filter((t) => !isFailedResult(t.result));
  return tests.filter((t) => isFailedResult(t.result));
};

/** Case-insensitive substring match against the test's name, classname or file. */
export const matchesName = (test: Test, query: string): boolean => {
  const needle = query.trim().toLowerCase();
  if (!needle) return false;
  return [test.name, test.classname, test.file]
    .filter((v): v is string => Boolean(v))
    .some((v) => v.toLowerCase().includes(needle));
};

export const countByResult = (tests: Test[]): Record<string, number> => {
  const counts: Record<string, number> = {};
  for (const test of tests) {
    const key = test.result.trim().toLowerCase();
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
};
