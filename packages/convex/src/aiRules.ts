import { v } from 'convex/values';
import { api } from './_generated/api.js';
import { action } from './_generated/server.js';
import { DEFAULT_AI_MODEL } from './aiChat.js';
import { rankPatterns, type SuggestedPattern } from './lib/aiPatterns.js';
import { requireUser } from './lib/auth.js';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

// ponytail: hard caps keep one call's prompt bounded; batch if users select more.
const MAX_TRANSACTIONS = 300;
const MAX_DESCRIPTION = 200;

const SYSTEM_PROMPT = `You find recurring patterns in bank transaction descriptions so the user can later turn them into categorisation rules.

Return JSON only, shaped as:
{"patterns":[{"pattern":"...","label":"...","reason":"..."}]}

Rules:
- "pattern" must be a substring copied exactly from at least two of the given descriptions (case may differ). Pick the shortest text that identifies the group: a merchant name, a UPI handle, a payee, a reference prefix. Never a whole description, never a generic token like "UPI", "IMPS", "NEFT", "BANK" or a bank name on its own.
- "label" is a 2-5 word name for the group.
- "reason" is one short sentence on what the transactions have in common.
- Return at most 15 patterns, most useful first. Return {"patterns":[]} if nothing recurs.`;

export const suggestPatterns = action({
  args: {
    transactions: v.array(
      v.object({
        description: v.string(),
        type: v.string(),
        amount: v.number(),
      })
    ),
  },
  handler: async (ctx, args): Promise<SuggestedPattern[]> => {
    // Spends the deployment's OpenRouter credit, so callers must be signed in.
    // The rows come from the caller's own table view; nothing is read or written.
    await requireUser(ctx);

    if (!process.env.OPENROUTER_API_KEY) {
      throw new Error('AI is not configured');
    }

    const rows = args.transactions.slice(0, MAX_TRANSACTIONS).map((t) => ({
      ...t,
      description: t.description.slice(0, MAX_DESCRIPTION),
    }));
    if (rows.length < 2) return [];

    const settings = await ctx.runQuery(api.userSettings.getUserSettings, {});

    const response = await fetch(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'X-Title': 'Kanak',
      },
      body: JSON.stringify({
        model: settings.aiModel ?? DEFAULT_AI_MODEL,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: rows
              .map((t) => `${t.type}\t${t.amount}\t${t.description}`)
              .join('\n'),
          },
        ],
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(`OpenRouter ${response.status}: ${detail.slice(0, 300)}`);
    }

    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    return rankPatterns(
      parsePatterns(data.choices?.[0]?.message?.content ?? ''),
      rows.map((t) => t.description)
    );
  },
});

function parsePatterns(
  content: string
): { pattern: string; label: string; reason: string }[] {
  // Some models wrap JSON in a code fence even when asked not to.
  const json = content.slice(
    content.indexOf('{'),
    content.lastIndexOf('}') + 1
  );
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed?.patterns) ? parsed.patterns : [];
  } catch {
    return [];
  }
}
