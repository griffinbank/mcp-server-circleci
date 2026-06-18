import { z } from 'zod';
import { jobLocatorShape } from '../shared/jobLocatorSchema.js';

export const approveJobInputSchema = z.object({
  ...jobLocatorShape,
  jobName: z
    .string()
    .describe(
      `Optional. Restrict which approval job(s) to approve by a case-insensitive
      substring of the job name (e.g. "hold", "deploy"). When omitted, every
      on-hold approval job found in scope is approved.`,
    )
    .optional(),
});
