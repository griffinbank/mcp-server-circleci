import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as clientModule from '../../clients/client.js';
import { getApprovableJobs } from './getApprovableJobs.js';

vi.mock('../../clients/client.js');

const onHoldApproval = {
  id: 'a',
  type: 'approval',
  status: 'on_hold',
  name: 'hold',
  approval_request_id: 'req-a',
};
const runningBuild = {
  id: 'b',
  type: 'build',
  status: 'running',
  name: 'test',
};
const approvedApproval = {
  id: 'c',
  type: 'approval',
  status: 'success',
  name: 'hold',
};

const mockClient = (client: Record<string, unknown>) =>
  vi.mocked(clientModule.getCircleCIClient).mockReturnValue(client as any);

describe('getApprovableJobs', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns only on-hold approval jobs for a given workflow', async () => {
    const getWorkflowJobs = vi
      .fn()
      .mockResolvedValue([onHoldApproval, runningBuild, approvedApproval]);
    mockClient({ jobs: { getWorkflowJobs } });

    const result = await getApprovableJobs({ workflowId: 'wf1' });

    expect(getWorkflowJobs).toHaveBeenCalledWith({ workflowId: 'wf1' });
    expect(result).toEqual([{ workflowId: 'wf1', job: onHoldApproval }]);
  });

  it('filters by jobName substring (case-insensitive)', async () => {
    const deployGate = {
      id: 'd',
      type: 'approval',
      status: 'on_hold',
      name: 'deploy-gate',
      approval_request_id: 'req-d',
    };
    mockClient({
      jobs: {
        getWorkflowJobs: vi
          .fn()
          .mockResolvedValue([onHoldApproval, deployGate]),
      },
    });

    const result = await getApprovableJobs({
      workflowId: 'wf1',
      jobName: 'DEPLOY',
    });

    expect(result).toEqual([{ workflowId: 'wf1', job: deployGate }]);
  });

  it('resolves the latest pipeline and searches all its workflows for a branch', async () => {
    const getPipelines = vi.fn().mockResolvedValue([{ id: 'pipe1' }]);
    const getPipelineWorkflows = vi
      .fn()
      .mockResolvedValue([{ id: 'wfA' }, { id: 'wfB' }]);
    const getWorkflowJobs = vi
      .fn()
      .mockImplementation(({ workflowId }: { workflowId: string }) =>
        Promise.resolve(
          workflowId === 'wfB' ? [onHoldApproval] : [runningBuild],
        ),
      );
    mockClient({
      jobs: { getWorkflowJobs },
      pipelines: { getPipelines, getPipelineByNumber: vi.fn() },
      workflows: { getPipelineWorkflows },
    });

    const result = await getApprovableJobs({
      projectSlug: 'gh/org/repo',
      branch: 'main',
    });

    expect(getPipelines).toHaveBeenCalledWith({
      projectSlug: 'gh/org/repo',
      branch: 'main',
    });
    expect(result).toEqual([{ workflowId: 'wfB', job: onHoldApproval }]);
  });

  it('uses the pipeline number when provided and returns its on-hold jobs', async () => {
    const getPipelineByNumber = vi.fn().mockResolvedValue({ id: 'pipe9' });
    const getPipelines = vi.fn();
    const getPipelineWorkflows = vi.fn().mockResolvedValue([{ id: 'wfX' }]);
    const getWorkflowJobs = vi.fn().mockResolvedValue([onHoldApproval]);
    mockClient({
      jobs: { getWorkflowJobs },
      pipelines: { getPipelines, getPipelineByNumber },
      workflows: { getPipelineWorkflows },
    });

    const result = await getApprovableJobs({
      projectSlug: 'gh/org/repo',
      pipelineNumber: 9,
    });

    expect(getPipelineByNumber).toHaveBeenCalledWith({
      projectSlug: 'gh/org/repo',
      pipelineNumber: 9,
    });
    expect(getPipelines).not.toHaveBeenCalled();
    expect(getPipelineWorkflows).toHaveBeenCalledWith({ pipelineId: 'pipe9' });
    expect(result).toEqual([{ workflowId: 'wfX', job: onHoldApproval }]);
  });

  it('throws when neither a workflow nor a project can be determined', async () => {
    mockClient({});
    await expect(getApprovableJobs({})).rejects.toThrow(
      'A project, branch, or workflow URL is required',
    );
  });
});
