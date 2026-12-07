/** Run: npx tsx scripts/check-rule-not-contains.ts */
import assert from 'node:assert';
import { matchesGroupFilter } from '../packages/convex/src/lib/ruleMatcher';

const tx = (description: string) => ({ description }) as any;

// "train" but not "train shan": the case notContains exists for.
const trainOnly = {
  id: 'g',
  operator: 'and',
  filters: [
    { id: 'a', field: 'description', operator: 'contains', value: 'train' },
    { id: 'b', field: 'description', operator: 'notContains', value: 'Shan' },
  ],
} as any;

assert.strictEqual(matchesGroupFilter(tx('UPI/Train ticket'), trainOnly), true);
assert.strictEqual(matchesGroupFilter(tx('UPI/train SHAN'), trainOnly), false);
assert.strictEqual(matchesGroupFilter(tx('UPI/Swiggy'), trainOnly), false);
console.log('ok');
