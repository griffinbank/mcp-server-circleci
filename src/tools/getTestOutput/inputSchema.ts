import { z } from 'zod';
import { jobLocatorShape } from '../shared/jobLocatorSchema.js';

export const getTestOutputInputSchema = z.object({
  testName: z.string().describe(
    `The test to fetch full output for. Matched as a case-insensitive substring
      against each test's name, classname, and file, so you can pass a test name,
      a class, or a bazel target path (e.g. "test/griffin/proc/foo_test"). If it
      matches more than one test, all matches are returned.`,
  ),
  ...jobLocatorShape,
});
