import { describe, expect, it } from 'vitest';
import {
  FEATURE_GROUPS,
  FEATURES_CTA_LABEL,
  FEATURES_SECTION_HEADING,
  FEATURES_SECTION_INTRO,
} from '@/lib/features';

describe('landing page features data', () => {
  it('has 4 groups of 3 items (12 total) with unique ids and sequential numbers', () => {
    expect(FEATURE_GROUPS).toHaveLength(4);
    expect(FEATURE_GROUPS.map((group) => group.title)).toEqual(['Write', 'See', 'Check', 'Ship']);

    const items = FEATURE_GROUPS.flatMap((group) => {
      expect(group.items).toHaveLength(3);
      return group.items;
    });

    expect(items).toHaveLength(12);

    const groupIds = FEATURE_GROUPS.map((group) => group.id);
    expect(new Set(groupIds).size).toBe(4);

    const itemIds = items.map((item) => item.id);
    expect(new Set(itemIds).size).toBe(12);

    expect(items.map((item) => item.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it('contains no em dashes, en dashes, curly quotes, or forbidden names', () => {
    const allStrings = [
      FEATURES_SECTION_HEADING,
      FEATURES_SECTION_INTRO,
      FEATURES_CTA_LABEL,
      ...FEATURE_GROUPS.flatMap((group) => [
        group.title,
        ...group.items.flatMap((item) => [item.title, item.description]),
      ]),
    ];

    for (const text of allStrings) {
      expect(text).not.toMatch(/[\u2013\u2014\u2018\u2019\u201C\u201D]/);
      expect(text.toLowerCase()).not.toContain('moon devs');
    }
  });
});
