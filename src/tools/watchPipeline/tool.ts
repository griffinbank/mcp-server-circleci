import { watchPipelineInputSchema } from './inputSchema.js';
import { option1DescriptionBranchRequired } from '../shared/constants.js';

export const watchPipelineTool = {
  name: 'watch_pipeline' as const,
  description: `
    This tool waits for a branch's latest CircleCI pipeline to finish, polling its
    workflows until they are all done (or a timeout elapses), then returns their status.

    Use this instead of get_latest_pipeline_status when you want to BLOCK until CI is
    done rather than take a single snapshot (e.g. after pushing, wait for the result).

    Behaviour:
    - Polls the latest pipeline for the branch until no workflow is still running, then
      returns each workflow's final status (success, failed, error, canceled, ...).
    - A workflow that is "on_hold" counts as done: it is waiting on a manual approval and
      will not progress on its own. Use the approve_job tool to release it, then watch again.
    - If the timeout elapses while CI is still running, the current status is returned with
      a note; call the tool again to keep watching.

    Parameters:
    - timeoutSeconds: how long to poll before returning (default 120, max 600).
    - pollIntervalSeconds: seconds between checks (default 10).

    Input options (EXACTLY ONE of these THREE options must be used):

    ${option1DescriptionBranchRequired}

    Option 2 - Direct URL:
    - projectURL: a CircleCI project, pipeline, workflow, or job URL (a ?branch= is used
      if present)

    Option 3 - Project Detection (ALL of these must be provided together):
    - workspaceRoot: The absolute path to the workspace root
    - gitRemoteURL: The URL of the git remote repository
    - branch: The name of the current branch
    `,
  inputSchema: watchPipelineInputSchema,
};
