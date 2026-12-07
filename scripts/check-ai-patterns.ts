/** Run: npx tsx scripts/check-ai-patterns.ts */
import assert from 'node:assert';
import { rankPatterns } from '../packages/convex/src/lib/aiPatterns';

const descriptions = [
  'UPI/Swiggy/swiggy@icici/Order 1',
  'UPI/SWIGGY/swiggy@icici/Order 2',
  'UPI/Swiggy/swiggy@icici/Order 3',
  'UPI/Zomato/zomato@hdfc/Order 9',
  'NEFT/Rent/Landlord',
];

const out = rankPatterns(
  [
    { pattern: 'zomato', label: 'Zomato' }, // one match: dropped
    { pattern: 'swiggy@icici', label: 'Swiggy' },
    { pattern: 'SWIGGY@ICICI', label: 'dup' }, // case-insensitive duplicate
    { pattern: 'UPI', label: 'UPI' },
    { pattern: 'ab', label: 'too short' },
    { pattern: 42 } as any,
  ],
  descriptions
);

assert.deepStrictEqual(
  out.map((p) => [p.pattern, p.matchCount]),
  [
    ['UPI', 4],
    ['swiggy@icici', 3],
  ]
);
assert.strictEqual(out[1].examples.length, 3);
console.log('ok');
