import { ToolCallback } from '@modelcontextprotocol/sdk/server/mcp.js';
import { approveJobInputSchema } from './inputSchema.js';
import { getCircleCIClient } from '../../clients/client.js';
import { getAppURL } from '../../clients/circleci/index.js';
import { getWorkflowIdFromURL } from '../../lib/getWorkflowIdFromURL.js';
import { getApprovableJobs } from '../../lib/approve-job/getApprovableJobs.js';
import { resolveJobTestParams } from '../../lib/pipeline-job-tests/resolveJobTestParams.js';
import mcpErrorOutput from '../../lib/mcpErrorOutput.js';

export const approveJob: ToolCallback<{
  params: typeof approveJobInputSchema;
}> = async (args) => {
  const { jobName, projectURL } = args.params ?? {};

  // A blank jobName filters to nothing, so it would approve every hold in scope.
  if (jobName !== undefined && !jobName.trim()) {
    return mcpErrorOutput(
      'jobName must not be blank. Omit it to approve all on-hold approval jobs in scope.',
    );
  }

  const resolved = await resolveJobTestParams(args.params ?? {});
  if (!resolved.ok) {
    return resolved.response;
  }
  const { projectSlug, pipelineNumber, branch } = resolved.params;
  const workflowId = projectURL ? getWorkflowIdFromURL(projectURL) : undefined;

  let approvable;
  try {
    approvable = await getApprovableJobs({
      projectSlug,
      pipelineNumber,
      branch,
      workflowId,
      jobName,
    });
  } catch (error) {
    return mcpErrorOutput(
      error instanceof Error ? error.message : 'Failed to find approval jobs',
    );
  }

  if (approvable.length === 0) {
    const scope = jobName ? ` matching "${jobName}"` : '';
    return {
      content: [
        {
          type: 'text',
          text: `No on-hold approval jobs${scope} found. A job can only be approved while its status is "on_hold".`,
        },
      ],
    };
  }

  const circleci = getCircleCIClient();
  const baseURL = getAppURL();
  const lines: string[] = [];
  let failures = 0;

  for (const { workflowId: wfId, job } of approvable) {
    const label = job.name ?? job.id;
    const url = `${baseURL}/pipelines/workflows/${wfId}`;
    try {
      await circleci.workflows.approveJob({
        workflowId: wfId,
        approvalRequestId: job.approval_request_id ?? job.id,
      });
      lines.push(`- Approved "${label}" in [workflow](${url})`);
    } catch (error) {
      failures++;
      const reason = error instanceof Error ? error.message : 'unknown error';
      lines.push(
        `- FAILED to approve "${label}" in [workflow](${url}): ${reason}`,
      );
    }
  }

  if (failures === approvable.length) {
    return mcpErrorOutput(`Failed to approve any jobs:\n${lines.join('\n')}`);
  }

  const approved = approvable.length - failures;
  const warning =
    failures > 0 ? `WARNING: ${failures} approval(s) failed.\n` : '';
  return {
    content: [
      {
        type: 'text',
        text: `${warning}Approved ${approved} of ${approvable.length} on-hold approval job(s):\n${lines.join('\n')}`,
      },
    ],
  };
};
