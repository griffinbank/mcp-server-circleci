import { approveJobInputSchema } from './inputSchema.js';
import { option1DescriptionBranchRequired } from '../shared/constants.js';

export const approveJobTool = {
  name: 'approve_job' as const,
  description: `
    This tool approves a pending approval ("hold") job in a CircleCI workflow, so a
    workflow that is paused waiting on a manual approval can continue.

    Use this when a pipeline is blocked on a manual-approval/hold gate and you want to
    let it proceed (for example, after a PR's checks have passed).

    What it does:
    - Finds the on-hold approval jobs in scope and approves each one.
    - By default it approves EVERY on-hold approval job found. To approve only a specific
      gate, ALSO pass jobName (a case-insensitive substring of the job name, e.g. "hold"
      or "deploy") alongside whichever input option you use.
    - If nothing is on hold, it reports that and approves nothing.

    Scope is determined by the input. A workflow OR job URL approves all holds in that one
    workflow; a branch/pipeline approves holds across all workflows of the latest (or
    specified) pipeline. Because approval is irreversible, prefer the narrowest scope and
    use jobName when more than one hold may be present.

    Choose EXACTLY ONE of the THREE input options below to locate the workflow(s). jobName
    is an optional filter you may add to any of them.

    ${option1DescriptionBranchRequired}

    Option 2 - Direct URL:
    - projectURL: a CircleCI workflow, pipeline, or job URL

    Option 3 - Project Detection (ALL of these must be provided together):
    - workspaceRoot: The absolute path to the workspace root
    - gitRemoteURL: The URL of the git remote repository
    - branch: The name of the current branch
    `,
  inputSchema: approveJobInputSchema,
};
