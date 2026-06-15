import { getJobTestResultsInputSchema } from './inputSchema.js';
import { option1DescriptionBranchRequired } from '../shared/constants.js';

export const getJobTestResultsTool = {
  name: 'get_job_test_results' as const,
  description: `
    This tool retrieves test metadata for a CircleCI job.

    PRIORITY USE CASE:
    - When asked "are tests passing in CI?" or similar questions about test status
    - When asked to "fix failed tests in CI" or help with CI test failures
    - Use this tool to check if tests are passing in CircleCI and identify failed tests

    Common use cases:
    - Get test metadata for a specific job
    - Get test metadata for all jobs in a project
    - Get test metadata for a specific branch
    - Get test metadata for a specific pipeline
    - Get test metadata for a specific workflow

    HOW THE OUTPUT WORKS:
    - By default this returns a COMPACT list of only the non-passing tests (failed,
      errored, or timed-out targets) with their metadata but WITHOUT the per-test
      output/stdout. The response leads with a summary of total tests by result.
      This is what you should reach for first when investigating CI failures.
    - To see the full failure message / stdout for a specific test, use the
      get_test_output tool with that test's name (or its bazel target path / class).
      That keeps this list compact so every failing target stays visible.
    - To widen the list, set filterByTestsResult: 'success' (passing only) or 'all'.

    Input options (EXACTLY ONE of these THREE options must be used):

    ${option1DescriptionBranchRequired}

    Option 2 - Direct URL (provide ONE of these):
    - projectURL: The URL of the CircleCI job in any of these formats:
      * Job URL: https://app.circleci.com/pipelines/gh/organization/project/123/workflows/abc-def/jobs/789
      * Workflow URL: https://app.circleci.com/pipelines/gh/organization/project/123/workflows/abc-def
      * Pipeline URL: https://app.circleci.com/pipelines/gh/organization/project/123

    Option 3 - Project Detection (ALL of these must be provided together):
    - workspaceRoot: The absolute path to the workspace root
    - gitRemoteURL: The URL of the git remote repository
    - branch: The name of the current branch
    
    For simple test status checks (e.g., "are tests passing in CI?") or fixing failed tests, prefer Option 1 with a recent pipeline URL if available.

    Additional Requirements:
    - Never call this tool with incomplete parameters
    - If using Option 1, make sure to extract the projectSlug exactly as provided by listFollowedProjects and include the branch parameter
    - If using Option 2, the URL MUST be provided by the user - do not attempt to construct or guess URLs
    - If using Option 3, ALL THREE parameters (workspaceRoot, gitRemoteURL, branch) must be provided
    - If none of the options can be fully satisfied, ask the user for the missing information before making the tool call
    `,
  inputSchema: getJobTestResultsInputSchema,
};
