import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getJobTestResults } from './handler.js';
import * as projectDetection from '../../lib/project-detection/index.js';
import * as getJobTestsModule from '../../lib/pipeline-job-tests/getJobTests.js';
import * as formatJobTestsModule from '../../lib/pipeline-job-tests/formatJobTests.js';
import { Test } from '../../clients/schemas.js';

vi.mock('../../lib/project-detection/index.js');
vi.mock('../../lib/pipeline-job-tests/getJobTests.js');
vi.mock('../../lib/pipeline-job-tests/formatJobTests.js');

const mockJobTests = (tests: Test[]) => {
  vi.spyOn(getJobTestsModule, 'getJobTests').mockResolvedValue({
    tests,
    total: tests.length,
    counts: { success: tests.length },
  });
  vi.spyOn(formatJobTestsModule, 'formatJobTests').mockReturnValue({
    content: [{ type: 'text', text: 'Test results output' }],
  });
};

const sampleTests: Test[] = [
  {
    message: 'No failures',
    run_time: 0.5,
    file: 'src/test.js',
    result: 'success',
    name: 'should pass the test',
    classname: 'TestClass',
  },
];

const run = (params: Record<string, unknown>) =>
  getJobTestResults({ params } as any, {
    signal: new AbortController().signal,
  });

describe('getJobTestResults handler', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns an MCP error when no inputs are provided', async () => {
    const response = await run({});
    expect(response).toHaveProperty('isError', true);
    expect(response.content[0]).toHaveProperty('type', 'text');
  });

  it('returns an MCP error when project cannot be identified', async () => {
    vi.spyOn(projectDetection, 'identifyProjectSlug').mockResolvedValue(
      undefined,
    );
    const response = await run({
      workspaceRoot: '/workspace',
      gitRemoteURL: 'https://github.com/org/repo.git',
      branch: 'main',
    });
    expect(response).toHaveProperty('isError', true);
  });

  it('returns an MCP error when projectSlug is provided without branch', async () => {
    const response = await run({ projectSlug: 'gh/org/repo' });
    expect(response).toHaveProperty('isError', true);
    expect(response.content[0].text).toContain('Branch not provided');
  });

  it('defaults to the failures-only list for a specific job', async () => {
    vi.spyOn(projectDetection, 'getProjectSlugFromURL').mockReturnValue(
      'gh/org/repo',
    );
    vi.spyOn(projectDetection, 'getJobNumberFromURL').mockReturnValue(123);
    mockJobTests(sampleTests);

    await run({
      projectURL:
        'https://app.circleci.com/pipelines/gh/org/repo/123/workflows/abc-def/jobs/123',
    });

    expect(getJobTestsModule.getJobTests).toHaveBeenCalledWith(
      expect.objectContaining({
        projectSlug: 'gh/org/repo',
        jobNumber: 123,
        filterByTestsResult: 'failure',
      }),
    );
  });

  it('passes an explicit result filter through', async () => {
    mockJobTests(sampleTests);

    await run({
      projectSlug: 'gh/org/repo',
      branch: 'main',
      filterByTestsResult: 'all',
    });

    expect(getJobTestsModule.getJobTests).toHaveBeenCalledWith(
      expect.objectContaining({ filterByTestsResult: 'all' }),
    );
  });
});
