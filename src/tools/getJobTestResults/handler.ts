import { ToolCallback } from '@modelcontextprotocol/sdk/server/mcp.js';
import { getJobTestResultsInputSchema } from './inputSchema.js';
import { getJobTests } from '../../lib/pipeline-job-tests/getJobTests.js';
import { formatJobTests } from '../../lib/pipeline-job-tests/formatJobTests.js';
import { resolveJobTestParams } from '../../lib/pipeline-job-tests/resolveJobTestParams.js';

export const getJobTestResults: ToolCallback<{
  params: typeof getJobTestResultsInputSchema;
}> = async (args) => {
  const { filterByTestsResult } = args.params ?? {};

  const resolved = await resolveJobTestParams(args.params ?? {});
  if (!resolved.ok) {
    return resolved.response;
  }

  const testResults = await getJobTests({
    ...resolved.params,
    filterByTestsResult: filterByTestsResult ?? 'failure',
  });

  return formatJobTests(testResults);
};
