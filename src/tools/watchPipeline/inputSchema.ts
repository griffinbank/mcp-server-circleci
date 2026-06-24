import { z } from 'zod';
import { jobLocatorShape } from '../shared/jobLocatorSchema.js';

export const watchPipelineInputSchema = z.object({
  ...jobLocatorShape,
  timeoutSeconds: z
    .number()
    .int()
    .min(5)
    .max(600)
    .describe(
      `How long to poll before returning, in seconds. Default 120, max 600. If the
      pipeline is still running when this elapses, the current status is returned and
      you can call again to keep watching.`,
    )
    .optional(),
  pollIntervalSeconds: z
    .number()
    .int()
    .min(2)
    .max(60)
    .describe('Seconds between status checks. Default 10.')
    .optional(),
});
