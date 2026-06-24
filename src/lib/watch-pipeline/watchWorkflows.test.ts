import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as clientModule from '../../clients/client.js';
import * as latestModule from '../latest-pipeline/getLatestPipelineWorkflows.js';
import { isWorkflowInProgress, watchWorkflows } from './watchWorkflows.js';
import { Workflow } from '../../clients/schemas.js';

vi.mock('../../clients/client.js');
vi.mock('../latest-pipeline/getLatestPipelineWorkflows.js');

const wf = (status: string, overrides: Partial<Workflow> = {}): Workflow => ({
  id: 'w1',
  name: 'build',
  status,
  created_at: '2026-01-01T00:00:00Z',
  stopped_at: null,
  pipeline_number: 1,
  project_slug: 'gh/org/repo',
  pipeline_id: 'pipe1',
  ...overrides,
});

describe('isWorkflowInProgress', () => {
  it('treats running and failing as in progress', () => {
    expect(isWorkflowInProgress('running')).toBe(true);
    expect(isWorkflowInProgress('failing')).toBe(true);
    expect(isWorkflowInProgress('RUNNING')).toBe(true);
  });

  it('treats settled and on_hold statuses as not in progress', () => {
    for (const s of ['success', 'failed', 'error', 'canceled', 'on_hold']) {
      expect(isWorkflowInProgress(s)).toBe(false);
    }
    expect(isWorkflowInProgress(null)).toBe(false);
  });
});

describe('watchWorkflows', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns immediately when the latest pipeline is already settled', async () => {
    vi.spyOn(latestModule, 'getLatestPipelineWorkflows').mockResolvedValue([
      wf('success'),
    ]);
    const getPipelineWorkflows = vi.fn();
    vi.mocked(clientModule.getCircleCIClient).mockReturnValue({
      workflows: { getPipelineWorkflows },
    } as any);

    const result = await watchWorkflows({
      projectSlug: 'gh/org/repo',
      branch: 'main',
      timeoutSeconds: 120,
      pollIntervalSeconds: 10,
    });

    expect(result.settled).toBe(true);
    expect(getPipelineWorkflows).not.toHaveBeenCalled();
  });

  it('polls the pinned pipeline until it settles', async () => {
    vi.spyOn(latestModule, 'getLatestPipelineWorkflows').mockResolvedValue([
      wf('running'),
    ]);
    const getPipelineWorkflows = vi
      .fn()
      .mockResolvedValueOnce([wf('running')])
      .mockResolvedValueOnce([wf('success')]);
    vi.mocked(clientModule.getCircleCIClient).mockReturnValue({
      workflows: { getPipelineWorkflows },
    } as any);

    const result = await watchWorkflows({
      projectSlug: 'gh/org/repo',
      branch: 'main',
      timeoutSeconds: 120,
      pollIntervalSeconds: 0,
    });

    expect(result.settled).toBe(true);
    expect(result.workflows[0].status).toBe('success');
    expect(getPipelineWorkflows).toHaveBeenCalledWith({ pipelineId: 'pipe1' });
    expect(getPipelineWorkflows).toHaveBeenCalledTimes(2);
  });

  it('stops at the timeout while still running', async () => {
    vi.spyOn(latestModule, 'getLatestPipelineWorkflows').mockResolvedValue([
      wf('running'),
    ]);
    const getPipelineWorkflows = vi.fn();
    vi.mocked(clientModule.getCircleCIClient).mockReturnValue({
      workflows: { getPipelineWorkflows },
    } as any);

    const result = await watchWorkflows({
      projectSlug: 'gh/org/repo',
      branch: 'main',
      timeoutSeconds: 0,
      pollIntervalSeconds: 10,
    });

    expect(result.settled).toBe(false);
    expect(getPipelineWorkflows).not.toHaveBeenCalled();
  });

  it('settles immediately on an on_hold workflow without polling', async () => {
    vi.spyOn(latestModule, 'getLatestPipelineWorkflows').mockResolvedValue([
      wf('on_hold'),
    ]);
    const getPipelineWorkflows = vi.fn();
    vi.mocked(clientModule.getCircleCIClient).mockReturnValue({
      workflows: { getPipelineWorkflows },
    } as any);

    const result = await watchWorkflows({
      projectSlug: 'gh/org/repo',
      branch: 'main',
      timeoutSeconds: 120,
      pollIntervalSeconds: 10,
    });

    expect(result.settled).toBe(true);
    expect(getPipelineWorkflows).not.toHaveBeenCalled();
  });

  it('keeps waiting while no workflows exist yet, then settles when they appear', async () => {
    vi.spyOn(latestModule, 'getLatestPipelineWorkflows')
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([wf('success')]);
    vi.mocked(clientModule.getCircleCIClient).mockReturnValue({
      workflows: { getPipelineWorkflows: vi.fn() },
    } as any);

    const result = await watchWorkflows({
      projectSlug: 'gh/org/repo',
      branch: 'main',
      timeoutSeconds: 120,
      pollIntervalSeconds: 0,
    });

    expect(result.settled).toBe(true);
    expect(result.workflows[0].status).toBe('success');
    expect(latestModule.getLatestPipelineWorkflows).toHaveBeenCalledTimes(2);
  });

  it('does not report an empty pipeline as settled at the timeout', async () => {
    vi.spyOn(latestModule, 'getLatestPipelineWorkflows').mockResolvedValue([]);
    vi.mocked(clientModule.getCircleCIClient).mockReturnValue({
      workflows: { getPipelineWorkflows: vi.fn() },
    } as any);

    const result = await watchWorkflows({
      projectSlug: 'gh/org/repo',
      branch: 'main',
      timeoutSeconds: 0,
      pollIntervalSeconds: 10,
    });

    expect(result.settled).toBe(false);
  });
});
