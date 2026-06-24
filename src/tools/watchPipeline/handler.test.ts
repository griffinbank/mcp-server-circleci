import { describe, it, expect, vi, beforeEach } from 'vitest';
import { watchPipeline } from './handler.js';
import * as resolveModule from '../../lib/pipeline-job-tests/resolveJobTestParams.js';
import * as watchModule from '../../lib/watch-pipeline/watchWorkflows.js';
import mcpErrorOutput from '../../lib/mcpErrorOutput.js';
import { Workflow } from '../../clients/schemas.js';

vi.mock('../../lib/pipeline-job-tests/resolveJobTestParams.js');
// Mock only watchWorkflows; keep the real isWorkflowOnHold the handler relies on.
vi.mock(
  '../../lib/watch-pipeline/watchWorkflows.js',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('../../lib/watch-pipeline/watchWorkflows.js')
    >()),
    watchWorkflows: vi.fn(),
  }),
);

const wf = (status: string, name = 'build'): Workflow => ({
  id: 'w1',
  name,
  status,
  created_at: '2026-01-01T00:00:00Z',
  // A still-running workflow has no stop time.
  stopped_at: status === 'running' ? null : '2026-01-01T00:05:00Z',
  pipeline_number: 1,
  project_slug: 'gh/org/repo',
  pipeline_id: 'pipe1',
});

const run = (params: Record<string, unknown>) =>
  watchPipeline({ params } as any, { signal: new AbortController().signal });

const okResolve = () =>
  vi.spyOn(resolveModule, 'resolveJobTestParams').mockResolvedValue({
    ok: true,
    params: { projectSlug: 'gh/org/repo', branch: 'main' },
  } as any);

describe('watchPipeline handler', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns the resolver error for invalid inputs', async () => {
    vi.spyOn(resolveModule, 'resolveJobTestParams').mockResolvedValue({
      ok: false,
      response: mcpErrorOutput('bad input'),
    } as any);

    const response = await run({});
    expect(response).toHaveProperty('isError', true);
    expect(response.content[0].text).toContain('bad input');
  });

  it('reports a finished pipeline', async () => {
    okResolve();
    vi.spyOn(watchModule, 'watchWorkflows').mockResolvedValue({
      workflows: [wf('success')],
      settled: true,
    });

    const response = await run({ projectSlug: 'gh/org/repo', branch: 'main' });
    expect(response.content[0].text).toContain('Pipeline finished.');
    expect(response.content[0].text).toContain('Status: success');
  });

  it('flags an on-hold workflow and points at approve_job', async () => {
    okResolve();
    vi.spyOn(watchModule, 'watchWorkflows').mockResolvedValue({
      workflows: [wf('on_hold')],
      settled: true,
    });

    const response = await run({ projectSlug: 'gh/org/repo', branch: 'main' });
    expect(response.content[0].text).toContain('on hold');
    expect(response.content[0].text).toContain('approve_job');
  });

  it('flags on_hold even when a sibling is still running at the timeout', async () => {
    okResolve();
    vi.spyOn(watchModule, 'watchWorkflows').mockResolvedValue({
      workflows: [wf('running', 'build'), wf('on_hold', 'deploy')],
      settled: false,
    });

    const response = await run({ projectSlug: 'gh/org/repo', branch: 'main' });
    const text = response.content[0].text;
    expect(text).toContain('Still running');
    expect(text).toContain('on hold');
    expect(text).toContain('approve_job');
  });

  it('reports still-running on timeout and passes through poll params', async () => {
    okResolve();
    const watchSpy = vi
      .spyOn(watchModule, 'watchWorkflows')
      .mockResolvedValue({ workflows: [wf('running')], settled: false });

    const response = await run({
      projectSlug: 'gh/org/repo',
      branch: 'main',
      timeoutSeconds: 30,
      pollIntervalSeconds: 5,
    });

    expect(response.content[0].text).toContain('Still running after 30s');
    expect(watchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ timeoutSeconds: 30, pollIntervalSeconds: 5 }),
    );
  });
});
