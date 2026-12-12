import { describe, expect, it } from 'vitest';
import { fillDays, monthLabel } from './chartUtils';

describe('fillDays', () => {
  it('fills days without sales with zero', () => {
    const { labels, series } = fillDays(['2026-12-10', '2026-12-12'], [500, 250], 3, new Date(2026, 11, 12));
    expect(labels).toEqual(['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12']);
    expect(series).toEqual([0, 500, 0, 250]);
  });

  it('labels months', () => {
    expect(monthLabel('2026-12')).toMatch(/Dec/);
  });
});
