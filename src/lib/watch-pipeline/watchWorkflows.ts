import { getCircleCIClient } from '../../clients/client.js';
import { Workflow } from '../../clients/schemas.js';
import { getLatestPipelineWorkflows } from '../latest-pipeline/getLatestPipelineWorkflows.js';

// on_hold is treated as settled, not in-progress: it won't advance on its own.
const IN_PROGRESS = new Set(['running', 'failing']);

export const isWorkflowInProgress = (status?: string | null): boolean =>
  status != null && IN_PROGRESS.has(status.toLowerCase());

export const isWorkflowOnHold = (status?: string | null): boolean =>
  status?.toLowerCase() === 'on_hold';

// Empty = the pipeline's workflows aren't created yet (common just after a push),
// so keep waiting rather than report "done".
const stillWaiting = (workflows: Workflow[]): boolean =>
  workflows.length === 0 ||
  workflows.some((w) => isWorkflowInProgress(w.status));

// Resolves on timeout OR abort, removing its listener on either path.
const sleep = (ms: number, signal?: AbortSignal): Promise<void> =>
  new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });

export type WatchResult = { workflows: Workflow[]; settled: boolean };

/**
 * Polls the latest pipeline's workflows until they settle, the timeout elapses,
 * or the signal aborts. Returns the final workflows and whether they settled.
 */
export const watchWorkflows = async ({
  projectSlug,
  branch,
  timeoutSeconds,
  pollIntervalSeconds,
  signal,
}: {
  projectSlug: string;
  branch?: string;
  timeoutSeconds: number;
  pollIntervalSeconds: number;
  signal?: AbortSignal;
}): Promise<WatchResult> => {
  const circleci = getCircleCIClient();
  let workflows = await getLatestPipelineWorkflows({ projectSlug, branch });
  const pipelineId = workflows[0]?.pipeline_id;
  const deadline = Date.now() + timeoutSeconds * 1000;

  while (stillWaiting(workflows) && !signal?.aborted) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    await sleep(Math.min(pollIntervalSeconds * 1000, remaining), signal);
    if (signal?.aborted) break;
    try {
      workflows = pipelineId
        ? await circleci.workflows.getPipelineWorkflows({ pipelineId })
        : await getLatestPipelineWorkflows({ projectSlug, branch });
    } catch (error) {
      // Keep the last-known workflows on a transient poll failure, retry next interval.
      console.error('watch_pipeline poll failed, retrying:', error);
    }
  }

  return { workflows, settled: !stillWaiting(workflows) };
};
