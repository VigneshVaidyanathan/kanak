export type SuggestedPattern = {
  /** Exact text that appears inside the matching descriptions. */
  pattern: string;
  /** Short human name for what the pattern is, e.g. "Swiggy food orders". */
  label: string;
  /** Why the model thinks these belong together. */
  reason: string;
  matchCount: number;
  examples: string[];
};

/**
 * Counts are computed here, not taken from the model: a pattern that matches
 * fewer than two selected descriptions is dropped, duplicates are merged.
 */
export function rankPatterns(
  raw: { pattern: unknown; label?: unknown; reason?: unknown }[],
  descriptions: string[]
): SuggestedPattern[] {
  const seen = new Set<string>();
  const out: SuggestedPattern[] = [];
  for (const p of raw) {
    if (typeof p.pattern !== 'string') continue;
    const pattern = p.pattern.trim();
    const key = pattern.toLowerCase();
    if (pattern.length < 3 || seen.has(key)) continue;
    seen.add(key);

    const matches = descriptions.filter((d) => d.toLowerCase().includes(key));
    if (matches.length < 2) continue;

    out.push({
      pattern,
      label: typeof p.label === 'string' ? p.label : pattern,
      reason: typeof p.reason === 'string' ? p.reason : '',
      matchCount: matches.length,
      examples: matches.slice(0, 3),
    });
  }
  return out.sort((a, b) => b.matchCount - a.matchCount);
}
