import { ToolCallback } from '@modelcontextprotocol/sdk/server/mcp.js';
import { watchPipelineInputSchema } from './inputSchema.js';
import { resolveJobTestParams } from '../../lib/pipeline-job-tests/resolveJobTestParams.js';
import {
  watchWorkflows,
  isWorkflowOnHold,
} from '../../lib/watch-pipeline/watchWorkflows.js';
import { formatLatestPipelineStatus } from '../../lib/latest-pipeline/formatLatestPipelineStatus.js';
import mcpErrorOutput from '../../lib/mcpErrorOutput.js';

export const watchPipeline: ToolCallback<{
  params: typeof watchPipelineInputSchema;
}> = async (args, extra) => {
  const { timeoutSeconds = 120, pollIntervalSeconds = 10 } = args.params ?? {};

  const resolved = await resolveJobTestParams(args.params ?? {});
  if (!resolved.ok) {
    return resolved.response;
  }
  const { projectSlug, branch } = resolved.params;

  let result;
  try {
    result = await watchWorkflows({
      projectSlug,
      branch,
      timeoutSeconds,
      pollIntervalSeconds,
      signal: extra.signal,
    });
  } catch (error) {
    return mcpErrorOutput(
      error instanceof Error ? error.message : 'Failed to watch pipeline',
    );
  }

  const body = formatLatestPipelineStatus(result.workflows).content[0].text;
  const onHold = result.workflows.some((workflow) =>
    isWorkflowOnHold(workflow.status),
  );

  // Held even while siblings run: re-watching alone never releases it.
  const holdNote = onHold
    ? ' A workflow is on hold, awaiting manual approval; use approve_job to release it.'
    : '';

  let header: string;
  if (!result.settled) {
    header = `Still running after ${timeoutSeconds}s. Call watch_pipeline again to keep waiting.${holdNote}`;
  } else {
    header = `Pipeline finished.${holdNote}`;
  }

  return { content: [{ type: 'text', text: `${header}\n\n${body}` }] };
};
