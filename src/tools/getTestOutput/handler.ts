import { ToolCallback } from '@modelcontextprotocol/sdk/server/mcp.js';
import { getTestOutputInputSchema } from './inputSchema.js';
import { getJobTests } from '../../lib/pipeline-job-tests/getJobTests.js';
import { renderJobTests } from '../../lib/pipeline-job-tests/formatJobTests.js';
import { resolveJobTestParams } from '../../lib/pipeline-job-tests/resolveJobTestParams.js';
import { outputWithFileSpill } from '../../lib/outputWithFileSpill.js';
import mcpErrorOutput from '../../lib/mcpErrorOutput.js';

export const getTestOutput: ToolCallback<{
  params: typeof getTestOutputInputSchema;
}> = async (args) => {
  const { testName } = args.params ?? {};

  if (!testName?.trim()) {
    return mcpErrorOutput('testName is required.');
  }

  const resolved = await resolveJobTestParams(args.params ?? {});
  if (!resolved.ok) {
    return resolved.response;
  }

  const testResults = await getJobTests({
    ...resolved.params,
    filterByTestsResult: 'all',
    filterByTestName: testName,
  });

  const outputText = renderJobTests(testResults, { includeMessage: true });
  return outputWithFileSpill(outputText, 'circleci-test-output');
};
