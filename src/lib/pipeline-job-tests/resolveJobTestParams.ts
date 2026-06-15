import {
  getProjectSlugFromURL,
  identifyProjectSlug,
  getJobNumberFromURL,
  getBranchFromURL,
  getPipelineNumberFromURL,
} from '../project-detection/index.js';
import mcpErrorOutput from '../mcpErrorOutput.js';
import { McpErrorResponse } from '../mcpResponse.js';

export type ResolvedJobTestParams = {
  projectSlug: string;
  pipelineNumber?: number;
  jobNumber?: number;
  branch?: string;
};

/**
 * Resolves the project/pipeline/job to fetch tests from, from any of the three
 * accepted input shapes. Returns the resolved params, or an MCP error response
 * when required inputs are missing.
 */
export const resolveJobTestParams = async (input: {
  projectSlug?: string;
  branch?: string;
  workspaceRoot?: string;
  gitRemoteURL?: string;
  projectURL?: string;
}): Promise<
  | { ok: true; params: ResolvedJobTestParams }
  | { ok: false; response: McpErrorResponse }
> => {
  const {
    projectSlug: inputProjectSlug,
    branch,
    workspaceRoot,
    gitRemoteURL,
    projectURL,
  } = input;

  let pipelineNumber: number | undefined;
  let projectSlug: string | undefined;
  let jobNumber: number | undefined;
  let branchFromURL: string | undefined;

  if (inputProjectSlug) {
    if (!branch) {
      return {
        ok: false,
        response: mcpErrorOutput(
          'Branch not provided. When using projectSlug, a branch must also be specified.',
        ),
      };
    }
    projectSlug = inputProjectSlug;
  } else if (projectURL) {
    pipelineNumber = getPipelineNumberFromURL(projectURL);
    projectSlug = getProjectSlugFromURL(projectURL);
    branchFromURL = getBranchFromURL(projectURL);
    jobNumber = getJobNumberFromURL(projectURL);
  } else if (workspaceRoot && gitRemoteURL && branch) {
    projectSlug = await identifyProjectSlug({ gitRemoteURL });
  } else {
    return {
      ok: false,
      response: mcpErrorOutput(
        'Missing required inputs. Please provide either: 1) projectSlug with branch, 2) projectURL, or 3) workspaceRoot with gitRemoteURL and branch.',
      ),
    };
  }

  if (!projectSlug) {
    return {
      ok: false,
      response: mcpErrorOutput(
        `Project not found. Please provide a valid project URL or project information (git remote URL: ${gitRemoteURL ?? 'n/a'}, branch: ${branch ?? 'n/a'}).`,
      ),
    };
  }

  return {
    ok: true,
    params: {
      projectSlug,
      pipelineNumber,
      jobNumber,
      branch: branchFromURL || branch,
    },
  };
};
