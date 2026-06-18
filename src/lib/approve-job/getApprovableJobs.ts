import { getCircleCIClient } from '../../clients/client.js';
import { WorkflowJob } from '../../clients/schemas.js';

export type ApprovableJob = { workflowId: string; job: WorkflowJob };

/**
 * Returns the on-hold approval jobs. `workflowId` scopes the search to one
 * workflow; otherwise all workflows of the pipeline (by number, or the latest
 * for `branch`) are searched. `jobName` is a case-insensitive substring filter.
 */
export const getApprovableJobs = async ({
  projectSlug,
  pipelineNumber,
  branch,
  workflowId,
  jobName,
}: {
  projectSlug?: string;
  pipelineNumber?: number;
  branch?: string;
  workflowId?: string;
  jobName?: string;
}): Promise<ApprovableJob[]> => {
  const circleci = getCircleCIClient();
  const needle = jobName?.trim().toLowerCase();

  const workflowIds = workflowId
    ? [workflowId]
    : await resolveWorkflowIds({ projectSlug, pipelineNumber, branch });

  const perWorkflow = await Promise.all(
    workflowIds.map(async (id) => ({
      id,
      jobs: await circleci.jobs.getWorkflowJobs({ workflowId: id }),
    })),
  );

  const approvable: ApprovableJob[] = [];
  for (const { id, jobs } of perWorkflow) {
    for (const job of jobs) {
      const isOnHoldApproval =
        job.type === 'approval' && job.status === 'on_hold';
      const matchesName =
        !needle || (job.name?.toLowerCase().includes(needle) ?? false);
      if (isOnHoldApproval && matchesName) {
        approvable.push({ workflowId: id, job });
      }
    }
  }
  return approvable;
};

const resolveWorkflowIds = async ({
  projectSlug,
  pipelineNumber,
  branch,
}: {
  projectSlug?: string;
  pipelineNumber?: number;
  branch?: string;
}): Promise<string[]> => {
  if (!projectSlug) {
    throw new Error('A project, branch, or workflow URL is required');
  }
  const circleci = getCircleCIClient();

  const pipeline =
    pipelineNumber != null
      ? await circleci.pipelines.getPipelineByNumber({
          projectSlug,
          pipelineNumber,
        })
      : (await circleci.pipelines.getPipelines({ projectSlug, branch }))?.[0];

  if (!pipeline) {
    throw new Error('Pipeline not found');
  }

  const workflows = await circleci.workflows.getPipelineWorkflows({
    pipelineId: pipeline.id,
  });
  return workflows.map((workflow) => workflow.id);
};
