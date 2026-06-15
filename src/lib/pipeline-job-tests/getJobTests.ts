import { getCircleCIClient } from '../../clients/client.js';
import { Pipeline, Test } from '../../clients/schemas.js';
import { rateLimitedRequests } from '../rateLimitedRequests/index.js';
import {
  TestsResultFilter,
  countByResult,
  filterByResult,
  matchesName,
} from './testResult.js';

export type JobTestsResult = {
  /** Tests remaining after the result and name filters are applied. */
  tests: Test[];
  /** Total tests fetched before filtering, across all jobs. */
  total: number;
  /** Count of every fetched test by its raw result string. */
  counts: Record<string, number>;
};

// A failed bazel suite can emit thousands of test.xml entries; page deep enough
// that timed-out targets survive to be listed.
const TEST_PAGINATION = { maxPages: 50, timeoutMs: 30000 };

/**
 * Retrieves test metadata for a specific job or all jobs in the latest pipeline.
 * `filterByTestsResult` defaults to `failure` (any non-passing test);
 * `filterByTestName` is a substring matched against name/classname/file.
 * Returns the filtered tests plus totals over the full unfiltered set.
 */
export const getJobTests = async ({
  projectSlug,
  pipelineNumber,
  jobNumber,
  branch,
  filterByTestsResult = 'failure',
  filterByTestName,
}: {
  projectSlug: string;
  pipelineNumber?: number;
  jobNumber?: number;
  branch?: string;
  filterByTestsResult?: TestsResultFilter;
  filterByTestName?: string;
}): Promise<JobTestsResult> => {
  const allTests = await fetchAllTests({
    projectSlug,
    pipelineNumber,
    jobNumber,
    branch,
  });

  let tests = filterByResult(allTests, filterByTestsResult);
  if (filterByTestName) {
    tests = tests.filter((test) => matchesName(test, filterByTestName));
  }

  return { tests, total: allTests.length, counts: countByResult(allTests) };
};

const fetchAllTests = async ({
  projectSlug,
  pipelineNumber,
  jobNumber,
  branch,
}: {
  projectSlug: string;
  pipelineNumber?: number;
  jobNumber?: number;
  branch?: string;
}): Promise<Test[]> => {
  const circleci = getCircleCIClient();

  if (jobNumber) {
    return circleci.tests.getJobTests({
      projectSlug,
      jobNumber,
      options: TEST_PAGINATION,
    });
  }

  let pipeline: Pipeline | undefined;
  if (pipelineNumber) {
    pipeline = await circleci.pipelines.getPipelineByNumber({
      projectSlug,
      pipelineNumber,
    });
  }

  if (!pipeline) {
    const pipelines = await circleci.pipelines.getPipelines({
      projectSlug,
      branch,
    });

    pipeline = pipelines?.[0];
    if (!pipeline) {
      throw new Error('Pipeline not found');
    }
  }

  const workflows = await circleci.workflows.getPipelineWorkflows({
    pipelineId: pipeline.id,
  });

  const jobs = (
    await Promise.all(
      workflows.map((workflow) =>
        circleci.jobs.getWorkflowJobs({ workflowId: workflow.id }),
      ),
    )
  ).flat();

  const testsArrays = await rateLimitedRequests(
    jobs.map((job) => async () => {
      if (!job.job_number) {
        console.error(`Job ${job.id} has no job number`);
        return [];
      }

      try {
        return await circleci.tests.getJobTests({
          projectSlug,
          jobNumber: job.job_number,
          options: TEST_PAGINATION,
        });
      } catch (error) {
        if (error instanceof Error && error.message.includes('404')) {
          console.error(`Job ${job.job_number} not found:`, error);
          return [];
        }
        if (error instanceof Error && error.message.includes('429')) {
          console.error(
            `Rate limited for job request ${job.job_number}:`,
            error,
          );
          return [];
        }
        // Drop one over-cap job's tests rather than failing the whole pipeline.
        if (
          error instanceof Error &&
          /Maximum number of pages|Timeout reached/.test(error.message)
        ) {
          console.error(`Pagination cap hit for job ${job.job_number}:`, error);
          return [];
        }
        throw error;
      }
    }),
  );

  return testsArrays.flat();
};
