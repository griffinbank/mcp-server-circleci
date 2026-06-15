import { describe, it, expect, afterEach, vi } from 'vitest';
import fs from 'fs';
import { outputWithFileSpill } from './outputWithFileSpill.js';

const MAX_LENGTH = 50000;

describe('outputWithFileSpill', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns small text inline without writing a file', () => {
    const writeSpy = vi.spyOn(fs, 'writeFileSync');
    const response = outputWithFileSpill('short output', 'prefix');
    expect(response.content[0].text).toBe('short output');
    expect(writeSpy).not.toHaveBeenCalled();
  });

  it('spills large text to a temp file and returns a capped preview + path', () => {
    const writeSpy = vi.spyOn(fs, 'writeFileSync').mockReturnValue(undefined);
    const big = 'x'.repeat(60000);

    const response = outputWithFileSpill(big, 'circleci-test-output');
    const text = response.content[0].text;

    expect(writeSpy).toHaveBeenCalledTimes(1);
    const [filePath, written] = writeSpy.mock.calls[0];
    expect(written).toBe(big);
    expect(String(filePath)).toContain('circleci-test-output');
    // The preview is capped at MAX_LENGTH, not just "shorter than the input".
    expect(text.startsWith('x'.repeat(MAX_LENGTH))).toBe(true);
    expect(text).toContain(
      `<output truncated at ${MAX_LENGTH} of ${big.length}`,
    );
    expect(text).toContain(String(filePath));
  });

  it('falls back to an inline preview when the temp file cannot be written', () => {
    vi.spyOn(fs, 'writeFileSync').mockImplementation(() => {
      throw new Error('ENOSPC');
    });
    const big = 'y'.repeat(60000);

    const text = outputWithFileSpill(big, 'circleci-test-output').content[0]
      .text;

    expect(text.startsWith('y'.repeat(MAX_LENGTH))).toBe(true);
    expect(text).toContain('could not write the full output');
    expect(text).toContain('ENOSPC');
  });
});
