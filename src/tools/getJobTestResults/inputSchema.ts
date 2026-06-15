import { z } from 'zod';
import { jobLocatorShape } from '../shared/jobLocatorSchema.js';

export const getJobTestResultsInputSchema = z.object({
  ...jobLocatorShape,
  filterByTestsResult: z
    .enum(['failure', 'success', 'all'])
    .describe(
      `Filter the tests by result. Defaults to "failure" when omitted.
      If "failure", only non-passing tests are returned (failed, errored, or timed-out targets).
      If "success", only passing tests are returned.
      If "all", every test is returned regardless of result.
      `,
    )
    .optional(),
});
