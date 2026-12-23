// Local teaching cases. No balance exists for any of them.

export interface Example {
  readonly name: string;
  readonly story: string;
  readonly predicate: unknown;
  readonly created: string;
  /** A close time worth looking at first. */
  readonly at: string;
}

export const examples: readonly Example[] = [
  {
    name: 'Cooling-off period',
    story: 'A customer asks why a payout created on 1 January cannot be claimed on 5 January.',
    predicate: { not: { rel_before: '604800' } },
    created: '2027-01-01T00:00:00Z',
    at: '2027-01-05T12:00:00Z',
  },
  {
    name: 'Claim deadline',
    story: 'A voucher must be claimed within 30 days. The customer writes on the very second it ends.',
    predicate: { rel_before: '2592000' },
    created: '2027-01-01T00:00:00Z',
    at: '2027-01-31T00:00:00Z',
  },
  {
    name: 'Two windows and a gap',
    story: 'Open early in January and again from the 20th. The customer tried in between.',
    predicate: {
      or: [
        { abs_before: '2027-01-10T00:00:00Z' },
        { not: { abs_before: '2027-01-20T00:00:00Z' } },
      ],
    },
    created: '2027-01-01T00:00:00Z',
    at: '2027-01-15T00:00:00Z',
  },
  {
    name: 'Nested: a week in January, or February onwards',
    story: 'An AND inside an OR. Read the rule tree from the bottom up.',
    predicate: {
      or: [
        {
          and: [
            { not: { abs_before: '2027-01-05T00:00:00Z' } },
            { abs_before: '2027-01-12T00:00:00Z' },
          ],
        },
        { not: { abs_before: '2027-02-01T00:00:00Z' } },
      ],
    },
    created: '2027-01-01T00:00:00Z',
    at: '2027-01-08T00:00:00Z',
  },
  {
    name: 'Rules that never overlap',
    story: 'Someone wrote "before the 5th AND from the 10th". No close time satisfies both.',
    predicate: {
      and: [
        { abs_before: '2027-01-05T00:00:00Z' },
        { not: { abs_before: '2027-01-10T00:00:00Z' } },
      ],
    },
    created: '2027-01-01T00:00:00Z',
    at: '2027-01-07T00:00:00Z',
  },
  {
    name: 'Deadline before creation',
    story: 'The fixed deadline had already passed when the balance was made.',
    predicate: { abs_before: '2026-12-01T00:00:00Z' },
    created: '2027-01-01T00:00:00Z',
    at: '2027-01-01T00:00:00Z',
  },
];
