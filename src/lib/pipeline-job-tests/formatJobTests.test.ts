import { describe, it, expect } from 'vitest';
import { Test } from '../../clients/schemas.js';
import { formatJobTests, renderJobTests } from './formatJobTests.js';

const test = (overrides: Partial<Test>): Test => ({
  message: '',
  run_time: 0,
  result: 'success',
  name: 'name',
  classname: 'classname',
  ...overrides,
});

describe('renderJobTests', () => {
  it('returns the no-results help when nothing was fetched', () => {
    expect(renderJobTests({ tests: [], total: 0, counts: {} })).toContain(
      'No test results found',
    );
  });

  it('leads with a summary of totals by result', () => {
    const text = renderJobTests({
      tests: [test({ result: 'failure', name: 'broke' })],
      total: 10,
      counts: { success: 9, failure: 1 },
    });
    expect(text).toContain('10 test(s) total');
    expect(text).toContain('9 success');
    expect(text).toContain('1 failure');
    expect(text).toContain('Showing 1 matching test(s)');
  });

  it('omits the message in compact (default) mode', () => {
    const text = renderJobTests({
      tests: [
        test({ result: 'failure', name: 'broke', message: 'STACKTRACE' }),
      ],
      total: 1,
      counts: { failure: 1 },
    });
    expect(text).toContain('Test name: broke');
    expect(text).not.toContain('STACKTRACE');
  });

  it('includes the message in detail mode', () => {
    const text = renderJobTests(
      {
        tests: [
          test({ result: 'failure', name: 'broke', message: 'STACKTRACE' }),
        ],
        total: 1,
        counts: { failure: 1 },
      },
      { includeMessage: true },
    );
    expect(text).toContain('STACKTRACE');
    expect(text).toContain('with full output');
  });

  it('lists failed tests before passing ones', () => {
    const text = renderJobTests({
      tests: [
        test({ result: 'success', name: 'passing' }),
        test({ result: 'failure', name: 'failing' }),
      ],
      total: 2,
      counts: { success: 1, failure: 1 },
    });
    expect(text.indexOf('failing')).toBeLessThan(text.indexOf('passing'));
  });

  it('explains an empty filtered result when tests exist but none matched', () => {
    const text = renderJobTests({
      tests: [],
      total: 5,
      counts: { success: 5 },
    });
    expect(text).toContain('5 test(s) total');
    expect(text).toContain('No tests matched');
  });
});

describe('formatJobTests', () => {
  it('wraps the compact render in an MCP response', () => {
    const response = formatJobTests({
      tests: [
        test({ result: 'failure', name: 'broke', message: 'STACKTRACE' }),
      ],
      total: 1,
      counts: { failure: 1 },
    });
    expect(response.content[0].type).toBe('text');
    expect(response.content[0].text).toContain('Test name: broke');
    expect(response.content[0].text).not.toContain('STACKTRACE');
  });
});
