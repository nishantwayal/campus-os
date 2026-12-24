import { describe, expect, it } from 'vitest';
import { extractRollNumber, getBatchFromRollNumber, getBatchLabel } from '../lib/batchUtils';

describe('batchUtils', () => {
  it('extracts numeric roll numbers from formatted and plain inputs', () => {
    expect(extractRollNumber('FY26CEA01')).toBe(1);
    expect(extractRollNumber('FY26CEP76')).toBe(76);
    expect(extractRollNumber('25')).toBe(25);
    expect(extractRollNumber(51)).toBe(51);
    expect(extractRollNumber('invalid')).toBeNull();
    expect(extractRollNumber('')).toBeNull();
  });

  it('derives NMIET batch automatically from roll number', () => {
    expect(getBatchFromRollNumber(1)).toBe(1);
    expect(getBatchFromRollNumber('FY26CEA25')).toBe(1);
    expect(getBatchFromRollNumber(26)).toBe(2);
    expect(getBatchFromRollNumber('FY26CEB50')).toBe(2);
    expect(getBatchFromRollNumber(51)).toBe(3);
    expect(getBatchFromRollNumber('FY26CEF77')).toBe(3);
    expect(getBatchFromRollNumber(0)).toBeNull();
  });

  it('formats batch labels cleanly', () => {
    expect(getBatchLabel('FY26CEA12')).toBe('Batch 1');
    expect(getBatchLabel('FY26CEA38')).toBe('Batch 2');
    expect(getBatchLabel('FY26CEA65')).toBe('Batch 3');
    expect(getBatchLabel('')).toBe('');
  });
});
