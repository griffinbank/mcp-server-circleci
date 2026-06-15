import { getTestOutputInputSchema } from './inputSchema.js';
import { option1DescriptionBranchRequired } from '../shared/constants.js';

export const getTestOutputTool = {
  name: 'get_test_output' as const,
  description: `
    This tool retrieves the full output (failure message / stdout) for an individual
    test in a CircleCI job.

    Use this after get_job_test_results has shown you which tests failed, to drill into
    one target's output. get_job_test_results lists failures compactly without their
    output; this tool returns the full output for the test(s) you name.

    Parameters:
    - testName (required): the test to fetch. Matched as a case-insensitive substring
      against each test's name, classname, and file, so you can pass a test name, a class,
      or a bazel target path. If it matches multiple tests, all matches are returned.

    If the output is large it is written to a temporary file and a truncated preview is
    returned with the file path; read that file for the full output.

    Input options (EXACTLY ONE of these THREE options must be used to locate the job):

    ${option1DescriptionBranchRequired}

    Option 2 - Direct URL:
    - projectURL: a CircleCI job, workflow, or pipeline URL

    Option 3 - Project Detection (ALL of these must be provided together):
    - workspaceRoot: The absolute path to the workspace root
    - gitRemoteURL: The URL of the git remote repository
    - branch: The name of the current branch
    `,
  inputSchema: getTestOutputInputSchema,
};
