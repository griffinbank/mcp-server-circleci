import { describe, it, expect, vi, beforeEach } from 'vitest';
import { approveJob } from './handler.js';
import * as clientModule from '../../clients/client.js';
import * as resolveModule from '../../lib/pipeline-job-tests/resolveJobTestParams.js';
import * as getApprovableModule from '../../lib/approve-job/getApprovableJobs.js';
import mcpErrorOutput from '../../lib/mcpErrorOutput.js';

vi.mock('../../clients/client.js');
vi.mock('../../lib/pipeline-job-tests/resolveJobTestParams.js');
vi.mock('../../lib/approve-job/getApprovableJobs.js');

const run = (params: Record<string, unknown>) =>
  approveJob({ params } as any, { signal: new AbortController().signal });

const okResolve = (params: Record<string, unknown> = {}) =>
  vi.spyOn(resolveModule, 'resolveJobTestParams').mockResolvedValue({
    ok: true,
    params: { projectSlug: 'gh/org/repo', branch: 'main', ...params },
  } as any);

describe('approveJob handler', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns the resolver error when inputs are invalid', async () => {
    vi.spyOn(resolveModule, 'resolveJobTestParams').mockResolvedValue({
      ok: false,
      response: mcpErrorOutput('bad input'),
    } as any);

    const response = await run({});
    expect(response).toHaveProperty('isError', true);
    expect(response.content[0].text).toContain('bad input');
  });

  it('errors on a blank jobName instead of approving everything', async () => {
    const getApprovable = vi.spyOn(getApprovableModule, 'getApprovableJobs');
    const response = await run({
      projectSlug: 'gh/org/repo',
      branch: 'main',
      jobName: '   ',
    });
    expect(response).toHaveProperty('isError', true);
    expect(response.content[0].text).toContain('jobName must not be blank');
    expect(getApprovable).not.toHaveBeenCalled();
  });

  it('scopes to the workflow id parsed from a workflow/job URL', async () => {
    okResolve();
    vi.mocked(clientModule.getCircleCIClient).mockReturnValue({
      workflows: { approveJob: vi.fn() },
    } as any);
    const getApprovable = vi
      .spyOn(getApprovableModule, 'getApprovableJobs')
      .mockResolvedValue([]);

    await run({
      projectURL:
        'https://app.circleci.com/pipelines/gh/org/repo/123/workflows/wf-abc-123/jobs/9',
    });

    expect(getApprovable).toHaveBeenCalledWith(
      expect.objectContaining({ workflowId: 'wf-abc-123' }),
    );
  });

  it('reports when nothing is on hold and approves nothing', async () => {
    okResolve();
    const approveJobApi = vi.fn();
    vi.mocked(clientModule.getCircleCIClient).mockReturnValue({
      workflows: { approveJob: approveJobApi },
    } as any);
    vi.spyOn(getApprovableModule, 'getApprovableJobs').mockResolvedValue([]);

    const response = await run({ projectSlug: 'gh/org/repo', branch: 'main' });

    expect(response.content[0].text).toContain('No on-hold approval jobs');
    expect(approveJobApi).not.toHaveBeenCalled();
  });

  it('approves each on-hold job using approval_request_id', async () => {
    okResolve();
    const approveJobApi = vi.fn().mockResolvedValue({ message: 'Accepted.' });
    vi.mocked(clientModule.getCircleCIClient).mockReturnValue({
      workflows: { approveJob: approveJobApi },
    } as any);
    vi.spyOn(getApprovableModule, 'getApprovableJobs').mockResolvedValue([
      {
        workflowId: 'wf1',
        job: {
          id: 'job-id',
          name: 'hold',
          type: 'approval',
          status: 'on_hold',
          approval_request_id: 'req-1',
        },
      },
    ]);

    const response = await run({ projectSlug: 'gh/org/repo', branch: 'main' });

    expect(approveJobApi).toHaveBeenCalledWith({
      workflowId: 'wf1',
      approvalRequestId: 'req-1',
    });
    expect(response).not.toHaveProperty('isError');
    expect(response.content[0].text).toContain('Approved 1 of 1');
    expect(response.content[0].text).toContain('hold');
  });

  it('falls back to the job id when approval_request_id is missing', async () => {
    okResolve();
    const approveJobApi = vi.fn().mockResolvedValue({ message: 'Accepted.' });
    vi.mocked(clientModule.getCircleCIClient).mockReturnValue({
      workflows: { approveJob: approveJobApi },
    } as any);
    vi.spyOn(getApprovableModule, 'getApprovableJobs').mockResolvedValue([
      {
        workflowId: 'wf1',
        job: {
          id: 'job-id',
          name: 'hold',
          type: 'approval',
          status: 'on_hold',
        },
      },
    ]);

    await run({ projectSlug: 'gh/org/repo', branch: 'main' });

    expect(approveJobApi).toHaveBeenCalledWith({
      workflowId: 'wf1',
      approvalRequestId: 'job-id',
    });
  });

  it('returns an error when every approval fails', async () => {
    okResolve();
    vi.mocked(clientModule.getCircleCIClient).mockReturnValue({
      workflows: { approveJob: vi.fn().mockRejectedValue(new Error('403')) },
    } as any);
    vi.spyOn(getApprovableModule, 'getApprovableJobs').mockResolvedValue([
      {
        workflowId: 'wf1',
        job: {
          id: 'job-id',
          name: 'hold',
          type: 'approval',
          status: 'on_hold',
          approval_request_id: 'req-1',
        },
      },
    ]);

    const response = await run({ projectSlug: 'gh/org/repo', branch: 'main' });

    expect(response).toHaveProperty('isError', true);
    expect(response.content[0].text).toContain('Failed to approve');
  });
});
