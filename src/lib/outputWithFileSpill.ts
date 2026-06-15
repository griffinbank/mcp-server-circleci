import fs from 'fs';
import os from 'os';
import path from 'path';
import { McpSuccessResponse } from './mcpResponse.js';

const MAX_LENGTH =
  parseInt(process.env.MAX_MCP_OUTPUT_LENGTH ?? '', 10) || 50000;

let spillCounter = 0;

const inline = (text: string): McpSuccessResponse => ({
  content: [{ type: 'text' as const, text }],
});

/**
 * MCP response for possibly-large text: returned inline when within the output
 * limit, otherwise written to a temp file (named with `filePrefix`) with a
 * truncated preview plus the file path returned in its place.
 */
export const outputWithFileSpill = (
  outputText: string,
  filePrefix: string,
): McpSuccessResponse => {
  if (outputText.length <= MAX_LENGTH) {
    return inline(outputText);
  }

  const preview = outputText.slice(0, MAX_LENGTH);
  try {
    const fileName = `${filePrefix}-${Date.now()}-${spillCounter++}.txt`;
    const filePath = path.join(os.tmpdir(), fileName);
    fs.writeFileSync(filePath, outputText, 'utf8');
    return inline(
      `${preview}\n\n<output truncated at ${MAX_LENGTH} of ${outputText.length} characters. Full output written to ${filePath} — read that file for the rest.>`,
    );
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return inline(
      `${preview}\n\n<output truncated at ${MAX_LENGTH} of ${outputText.length} characters; could not write the full output to a temp file: ${reason}>`,
    );
  }
};
