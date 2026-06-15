import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getTestOutput } from './handler.js';
import * as getJobTestsModule from '../../lib/pipeline-job-tests/getJobTests.js';
import { Test } from '../../clients/schemas.js';

vi.mock('../../lib/pipeline-job-tests/getJobTests.js');

const failingTest: Test = {
  message: 'exited with error code 142',
  run_time: 300,
  result: 'failure',
  name: 'test/griffin/proc/foo_test',
  classname: 'test/griffin/proc/foo_test',
};

const run = (params: Record<string, unknown>) =>
  getTestOutput({ params } as any, { signal: new AbortController().signal });

describe('getTestOutput handler', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('errors when testName is missing', async () => {
    const response = await run({ projectSlug: 'gh/org/repo', branch: 'main' });
    expect(response).toHaveProperty('isError', true);
    expect(response.content[0].text).toContain('testName is required');
  });

  it('errors on a whitespace-only testName instead of matching every test', async () => {
    const getJobTestsSpy = vi.spyOn(getJobTestsModule, 'getJobTests');
    const response = await run({
      projectSlug: 'gh/org/repo',
      branch: 'main',
      testName: '   ',
    });
    expect(response).toHaveProperty('isError', true);
    expect(getJobTestsSpy).not.toHaveBeenCalled();
  });

  it('errors when the job cannot be located', async () => {
    const response = await run({ testName: 'foo' });
    expect(response).toHaveProperty('isError', true);
  });

  it('fetches all results filtered to the named test, with full output', async () => {
    vi.spyOn(getJobTestsModule, 'getJobTests').mockResolvedValue({
      tests: [failingTest],
      total: 7162,
      counts: { success: 7156, failure: 6 },
    });

    const response = await run({
      projectSlug: 'gh/org/repo',
      branch: 'main',
      testName: 'foo_test',
    });

    expect(getJobTestsModule.getJobTests).toHaveBeenCalledWith(
      expect.objectContaining({
        projectSlug: 'gh/org/repo',
        filterByTestsResult: 'all',
        filterByTestName: 'foo_test',
      }),
    );
    // Full output for the named test is included.
    expect(response.content[0].text).toContain('exited with error code 142');
    expect(response.content[0].text).toContain('test/griffin/proc/foo_test');
  });
});
