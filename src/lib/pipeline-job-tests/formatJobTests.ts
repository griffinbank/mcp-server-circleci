import { Test } from '../../clients/schemas.js';
import { SEPARATOR } from '../outputTextTruncated.js';
import { outputWithFileSpill } from '../outputWithFileSpill.js';
import { JobTestsResult } from './getJobTests.js';
import { isFailedResult } from './testResult.js';

const noResultsMessage = `No test results found.

Possible reasons:
1. The selected job doesn't have test results reported
2. Tests might be reported in a different job in the workflow
3. The project may not be configured to collect test metadata

Try looking at a different job, pipeline, or branch. You can also check the project's CircleCI configuration to verify test reporting is set up correctly.

Note: Not all CircleCI jobs collect test metadata. This requires specific configuration in the .circleci/config.yml file using the store_test_results step.

For more information on how to configure test metadata collection, see the CircleCI documentation:
https://circleci.com/docs/collect-test-data/`;

const summaryLine = (total: number, counts: Record<string, number>): string => {
  const breakdown = Object.entries(counts)
    .sort(([, a], [, b]) => b - a)
    .map(([result, count]) => `${count} ${result}`)
    .join(', ');
  return `${total} test(s) total${breakdown ? ` (${breakdown})` : ''}.`;
};

const formatTest = (test: Test, includeMessage: boolean): string => {
  const fields = [
    test.file && `File Name: ${test.file}`,
    test.classname && `Classname: ${test.classname}`,
    test.name && `Test name: ${test.name}`,
    test.result && `Result: ${test.result}`,
    test.run_time !== undefined && `Run time: ${test.run_time}`,
    includeMessage && test.message && `Message: ${test.message}`,
  ].filter(Boolean);
  return `${SEPARATOR}${fields.join('\n')}`;
};

/**
 * Renders test results to plain text. By default each test is a compact
 * metadata block (no `message`); pass `includeMessage` for full per-test output.
 */
export const renderJobTests = (
  { tests, total, counts }: JobTestsResult,
  { includeMessage = false }: { includeMessage?: boolean } = {},
): string => {
  if (total === 0) {
    return noResultsMessage;
  }

  const header = `${summaryLine(total, counts)}\nShowing ${tests.length} matching test(s)${includeMessage ? ' with full output' : ''}.`;

  if (tests.length === 0) {
    return `${header}\n\nNo tests matched.`;
  }

  const ordered = [...tests].sort(
    (a, b) =>
      Number(isFailedResult(b.result)) - Number(isFailedResult(a.result)),
  );

  const body = ordered
    .map((test) => formatTest(test, includeMessage))
    .join('\n');
  return `${header}\n${body}`;
};

/** Compact-list MCP response for the get_job_test_results tool. */
export const formatJobTests = (result: JobTestsResult) =>
  outputWithFileSpill(renderJobTests(result), 'circleci-test-results');
