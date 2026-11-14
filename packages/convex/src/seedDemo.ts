import { ConvexError, v } from 'convex/values';
import type { Id } from './_generated/dataModel.js';
import { internalMutation } from './_generated/server.js';

/**
 * Fills one workspace with a complete demo dataset — every feature the app
 * has: bank accounts, categories, rules, 16 months of transactions, budgets
 * with recomputed actuals, a wealth sheet with monthly entries, upload
 * records, an edit-history batch and two AI chats.
 *
 * Internal and name-gated: it wipes the workspace's data before writing, so it
 * is only ever pointed at a workspace that exists to be thrown away.
 *
 *   cd packages/convex
 *   npx convex run seedDemo:seedDemoWorkspace '{"workspaceName":"Testing Family"}'
 *
 * Deterministic: the same `seed` produces the same numbers, so a screenshot
 * taken today still matches after a re-run.
 */

// mulberry32 — same series every run, so the demo never shifts under you.
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = ReturnType<typeof rng>;

const between = (r: Rand, min: number, max: number) =>
  Math.round(min + r() * (max - min));

const pick = <T>(r: Rand, items: readonly T[]) =>
  items[Math.floor(r() * items.length)] as T;

const MONTHS_OF_HISTORY = 16;

const BANK_ACCOUNTS = [
  {
    name: 'HDFC Salary',
    bankName: 'HDFC Bank',
    accountNumber: '50100XXXXXX412',
    ifscCode: 'HDFC0001234',
    branch: 'Indiranagar, Bengaluru',
  },
  {
    name: 'ICICI Joint',
    bankName: 'ICICI Bank',
    accountNumber: '00290XXXXXX881',
    ifscCode: 'ICIC0000029',
    branch: 'Koramangala, Bengaluru',
  },
  {
    name: 'SBI Savings',
    bankName: 'State Bank of India',
    accountNumber: '38104XXXXXX207',
    ifscCode: 'SBIN0004321',
    branch: 'Jayanagar, Bengaluru',
  },
  {
    name: 'Amex Card',
    bankName: 'American Express',
    accountNumber: 'XXXX-XXXXX-31007',
    ifscCode: undefined,
    branch: undefined,
  },
] as const;

// `type` and `priority` match the enums in @kanak/shared; `icon` is a lucide
// dynamic icon name, which is what the category picker stores.
const CATEGORIES = [
  ['Salary', 'income', undefined, '#16a34a', 'banknote'],
  ['Freelance', 'income', undefined, '#22c55e', 'laptop'],
  ['Interest', 'passive-savings', undefined, '#4ade80', 'piggy-bank'],
  ['Dividends', 'passive-savings', undefined, '#86efac', 'chart-pie'],
  ['Rent', 'expense', 'needs', '#ef4444', 'house'],
  ['Groceries', 'expense', 'needs', '#f97316', 'shopping-cart'],
  ['Utilities', 'expense', 'needs', '#f59e0b', 'zap'],
  ['Transport', 'expense', 'needs', '#eab308', 'car'],
  ['Healthcare', 'expense', 'needs', '#06b6d4', 'stethoscope'],
  ['Childcare', 'expense', 'needs', '#0ea5e9', 'baby'],
  ['Insurance', 'expense', 'insurance', '#3b82f6', 'shield'],
  ['Home Loan EMI', 'expense', 'liabilities', '#6366f1', 'landmark'],
  ['Credit Card Bill', 'expense', 'liabilities', '#8b5cf6', 'credit-card'],
  ['Dining Out', 'expense', 'wants', '#ec4899', 'utensils'],
  ['Entertainment', 'expense', 'wants', '#d946ef', 'clapperboard'],
  ['Shopping', 'expense', 'wants', '#a855f7', 'shopping-bag'],
  ['Travel', 'expense', 'wants', '#14b8a6', 'plane'],
  ['Subscriptions', 'expense', 'wants', '#64748b', 'repeat'],
  ['Mutual Fund SIP', 'savings', 'savings', '#0d9488', 'trending-up'],
  ['Emergency Fund', 'savings', 'savings', '#059669', 'shield-check'],
  ['PPF', 'passive-savings', 'savings', '#047857', 'vault'],
  [
    'Account Transfer',
    'intra-transfer',
    undefined,
    '#94a3b8',
    'arrow-left-right',
  ],
] as const;

const MERCHANTS = {
  Groceries: [
    'BigBasket order',
    'More Supermarket',
    'Zepto groceries',
    'Nature Basket',
    'Local kirana',
  ],
  'Dining Out': [
    'Swiggy order',
    'Zomato order',
    'Truffles Koramangala',
    'Third Wave Coffee',
    'Toit Brewpub',
  ],
  Transport: [
    'HP Petrol Pump',
    'Uber ride',
    'Indian Oil fuel',
    'Namma Metro recharge',
  ],
  Shopping: ['Amazon.in', 'Myntra', 'Decathlon', 'IKEA Bengaluru', 'Croma'],
  Entertainment: [
    'PVR Cinemas',
    'BookMyShow',
    'Steam games',
    'Spotify Premium',
  ],
  Healthcare: [
    'Apollo Pharmacy',
    'Practo consult',
    'Manipal Hospital',
    'Dr Lal PathLabs',
  ],
  Travel: [
    'IndiGo flights',
    'MakeMyTrip hotel',
    'IRCTC booking',
    'Airbnb Coorg',
  ],
  Childcare: ['Little Elly fees', 'Firstcry order', 'School bus fee'],
} as const;

export const seedDemoWorkspace = internalMutation({
  args: {
    workspaceName: v.string(),
    // Who to stamp the rows with, and who owns the workspace if it has to be
    // created. Defaults to the workspace's creator, else the first user.
    ownerEmail: v.optional(v.string()),
    seed: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const r = rng(args.seed ?? 20260207);
    const now = Date.now();

    const workspaces = await ctx.db.query('workspaces').collect();
    let workspace =
      workspaces.find((w) => w.name === args.workspaceName) ?? null;

    let userId: Id<'users'>;
    if (args.ownerEmail) {
      const email = args.ownerEmail.trim().toLowerCase();
      const user = await ctx.db
        .query('users')
        .withIndex('by_email', (q) => q.eq('email', email))
        .unique();
      if (!user) {
        throw new ConvexError(`No user with email ${email}.`);
      }
      userId = user._id;
    } else if (workspace) {
      userId = workspace.createdBy;
    } else {
      const first = await ctx.db.query('users').first();
      if (!first) {
        throw new ConvexError('No users exist to own the demo workspace.');
      }
      userId = first._id;
    }

    if (!workspace) {
      const workspaceId = await ctx.db.insert('workspaces', {
        name: args.workspaceName,
        pin: '424242',
        createdBy: userId,
        createdAt: now,
        updatedAt: now,
      });
      await ctx.db.insert('workspace_members', {
        workspaceId,
        userId,
        createdAt: now,
      });
      workspace = (await ctx.db.get(workspaceId))!;
    }

    const workspaceId = workspace._id;

    // Wipe first: re-running must replace the demo, not stack a second copy on
    // top of it. Scoped to this workspace, and every table below is indexed by
    // it.
    const wiped = await wipe(ctx, workspaceId);

    const stamp = { userId, workspaceId, createdAt: now, updatedAt: now };

    // --- Bank accounts -----------------------------------------------------
    for (const account of BANK_ACCOUNTS) {
      await ctx.db.insert('bank_accounts', {
        name: account.name,
        bankName: account.bankName,
        accountNumber: account.accountNumber,
        ifscCode: account.ifscCode,
        branch: account.branch,
        active: true,
        ...stamp,
      });
    }

    // --- Categories --------------------------------------------------------
    for (const [title, type, priority, color, icon] of CATEGORIES) {
      await ctx.db.insert('categories', {
        title,
        color,
        icon,
        type,
        priority,
        description: `${title} — demo data`,
        active: true,
        ...stamp,
      });
    }

    // --- Transaction rules -------------------------------------------------
    const rules: {
      title: string;
      field: string;
      operator: string;
      value: string;
      action: Record<string, unknown>;
    }[] = [
      {
        title: 'Swiggy and Zomato are dining',
        field: 'description',
        operator: 'contains',
        value: 'Swiggy',
        action: { category: 'Dining Out' },
      },
      {
        title: 'Fuel stops are transport',
        field: 'description',
        operator: 'contains',
        value: 'Petrol',
        action: { category: 'Transport', notes: 'Auto-categorised by rule' },
      },
      {
        title: 'Self transfers are internal',
        field: 'description',
        operator: 'startsWith',
        value: 'Self transfer',
        action: { category: 'Account Transfer', isInternal: 'yes' },
      },
    ];

    for (const [index, rule] of rules.entries()) {
      await ctx.db.insert('transaction_rules', {
        title: rule.title,
        filter: {
          id: `group-${index}`,
          operator: 'and',
          filters: [
            {
              id: `filter-${index}`,
              field: rule.field,
              operator: rule.operator,
              value: rule.value,
            },
          ],
        },
        action: rule.action,
        order: index,
        ...stamp,
      });
    }

    // --- Transactions ------------------------------------------------------
    const today = new Date();
    const transactionIds: Id<'transactions'>[] = [];

    const add = async (
      date: Date,
      description: string,
      amount: number,
      type: 'credit' | 'debit',
      bankAccount: string,
      category: string,
      extra?: { isInternal?: boolean; notes?: string; reason?: string }
    ) => {
      const at = date.getTime();
      const id = await ctx.db.insert('transactions', {
        date: at,
        accountingDate: at,
        description,
        amount,
        type,
        bankAccount,
        category,
        ...extra,
        ...stamp,
      });
      transactionIds.push(id);
      return id;
    };

    for (let back = MONTHS_OF_HISTORY - 1; back >= 0; back--) {
      const anchor = new Date(today.getFullYear(), today.getMonth() - back, 1);
      const year = anchor.getFullYear();
      const month = anchor.getMonth();
      const lastDay =
        back === 0 ? today.getDate() : new Date(year, month + 1, 0).getDate();
      const on = (day: number) =>
        new Date(year, month, Math.min(day, lastDay), 10, 30);
      const happened = (day: number) => day <= lastDay;

      // Income. March carries the annual bonus, which is what makes the
      // trajectory and insights screens interesting.
      if (happened(1)) {
        const bonus = month === 2 ? between(r, 180000, 260000) : 0;
        await add(
          on(1),
          'Acme Technologies — salary',
          235000 + between(r, -2000, 6000) + bonus,
          'credit',
          'HDFC Salary',
          'Salary',
          bonus ? { notes: 'Includes annual bonus' } : undefined
        );
      }
      if (r() > 0.55 && happened(18)) {
        await add(
          on(between(r, 14, 24)),
          'Consulting retainer — Northwind',
          between(r, 25000, 70000),
          'credit',
          'ICICI Joint',
          'Freelance'
        );
      }
      if (month % 3 === 0 && happened(28)) {
        await add(
          on(28),
          'Savings account interest',
          between(r, 1800, 4200),
          'credit',
          'SBI Savings',
          'Interest'
        );
      }
      if (month % 6 === 3 && happened(20)) {
        await add(
          on(20),
          'Equity dividend payout',
          between(r, 4000, 12000),
          'credit',
          'ICICI Joint',
          'Dividends'
        );
      }

      // Fixed outgoings.
      if (happened(3)) {
        await add(
          on(3),
          'Mutual fund SIP — Parag Parikh Flexi Cap',
          30000,
          'debit',
          'HDFC Salary',
          'Mutual Fund SIP'
        );
      }
      if (happened(5)) {
        await add(
          on(5),
          'Rent — Prestige Lakeside',
          58000,
          'debit',
          'HDFC Salary',
          'Rent'
        );
      }
      if (happened(7)) {
        await add(
          on(7),
          'Home loan EMI — HDFC',
          64500,
          'debit',
          'HDFC Salary',
          'Home Loan EMI'
        );
      }
      if (happened(10)) {
        await add(
          on(10),
          'Self transfer to emergency fund',
          20000,
          'debit',
          'HDFC Salary',
          'Account Transfer',
          { isInternal: true }
        );
        await add(
          on(10),
          'Self transfer from salary account',
          20000,
          'credit',
          'SBI Savings',
          'Account Transfer',
          { isInternal: true }
        );
      }
      if (happened(12)) {
        await add(
          on(12),
          'BESCOM electricity',
          between(r, 1800, 4800),
          'debit',
          'ICICI Joint',
          'Utilities'
        );
        await add(
          on(12),
          'ACT Fibernet broadband',
          1499,
          'debit',
          'ICICI Joint',
          'Utilities'
        );
        await add(
          on(12),
          'Airtel postpaid',
          999,
          'debit',
          'ICICI Joint',
          'Utilities'
        );
      }
      if (happened(15)) {
        await add(
          on(15),
          'Netflix subscription',
          649,
          'debit',
          'Amex Card',
          'Subscriptions'
        );
        await add(
          on(15),
          'Spotify Premium',
          119,
          'debit',
          'Amex Card',
          'Subscriptions'
        );
        await add(
          on(16),
          'iCloud storage',
          219,
          'debit',
          'Amex Card',
          'Subscriptions'
        );
      }
      if (happened(18)) {
        await add(
          on(18),
          'Amex card payment',
          between(r, 18000, 46000),
          'debit',
          'HDFC Salary',
          'Credit Card Bill'
        );
      }
      if (happened(22)) {
        await add(
          on(22),
          'Little Elly daycare fees',
          18500,
          'debit',
          'ICICI Joint',
          'Childcare'
        );
      }
      if (month % 3 === 1 && happened(24)) {
        await add(
          on(24),
          'HDFC Life term premium',
          between(r, 12000, 18000),
          'debit',
          'HDFC Salary',
          'Insurance'
        );
      }
      if (month % 12 === 6 && happened(25)) {
        await add(
          on(25),
          'Health insurance renewal — Star',
          between(r, 28000, 36000),
          'debit',
          'HDFC Salary',
          'Insurance'
        );
      }
      if (happened(26)) {
        await add(
          on(26),
          'PPF contribution',
          between(r, 10000, 15000),
          'debit',
          'SBI Savings',
          'PPF'
        );
      }

      // Everyday spend.
      const variable: [keyof typeof MERCHANTS, number, number, number][] = [
        ['Groceries', 5, 1400, 7200],
        ['Dining Out', 5, 450, 3800],
        ['Transport', 4, 600, 4200],
        ['Shopping', 3, 900, 14000],
        ['Entertainment', 2, 300, 2600],
        ['Healthcare', 1, 400, 6500],
      ];
      for (const [category, count, min, max] of variable) {
        for (let i = 0; i < count; i++) {
          if (r() > 0.78) continue;
          const day = between(r, 2, 28);
          if (!happened(day)) continue;
          await add(
            on(day),
            pick(r, MERCHANTS[category]),
            between(r, min, max),
            'debit',
            pick(r, ['HDFC Salary', 'ICICI Joint', 'Amex Card']),
            category
          );
        }
      }

      // A trip every few months, so Travel and the calendar have spikes.
      if (month % 4 === 2 && happened(20)) {
        await add(
          on(between(r, 8, 20)),
          pick(r, MERCHANTS.Travel),
          between(r, 18000, 72000),
          'debit',
          'Amex Card',
          'Travel',
          { reason: 'Family trip' }
        );
      }

      // One refund, so credits are not all income.
      if (r() > 0.7 && happened(21)) {
        await add(
          on(between(r, 10, 21)),
          'Amazon.in refund',
          between(r, 800, 4500),
          'credit',
          'Amex Card',
          'Shopping',
          { notes: 'Returned order' }
        );
      }
    }

    // --- Budgets, with actuals computed the way recalculateActuals does -----
    const BUDGETS: [string, number][] = [
      ['Rent', 58000],
      ['Groceries', 22000],
      ['Utilities', 5000],
      ['Transport', 9000],
      ['Healthcare', 6000],
      ['Childcare', 18500],
      ['Insurance', 6000],
      ['Home Loan EMI', 64500],
      ['Credit Card Bill', 32000],
      ['Dining Out', 12000],
      ['Entertainment', 4000],
      ['Shopping', 15000],
      ['Travel', 10000],
      ['Subscriptions', 1200],
      ['Mutual Fund SIP', 30000],
      ['PPF', 12500],
    ];

    const live = await ctx.db
      .query('transactions')
      .withIndex('by_workspaceId', (q) => q.eq('workspaceId', workspaceId))
      .collect();

    for (let back = 11; back >= 0; back--) {
      const anchor = new Date(today.getFullYear(), today.getMonth() - back, 1);
      const year = anchor.getFullYear();
      const month = anchor.getMonth() + 1;
      const start = new Date(year, month - 1, 1).getTime();
      const end = new Date(year, month, 0, 23, 59, 59).getTime();

      for (const [categoryId, amount] of BUDGETS) {
        const actual = live
          .filter(
            (t) =>
              t.category === categoryId &&
              t.isInternal !== true &&
              t.accountingDate >= start &&
              t.accountingDate <= end
          )
          .reduce(
            (sum, t) => sum + (t.type === 'debit' ? t.amount : -t.amount),
            0
          );

        await ctx.db.insert('budgets', {
          categoryId,
          month,
          year,
          amount,
          actual: Math.abs(actual),
          note: back === 0 ? 'Current month — demo data' : undefined,
          ...stamp,
        });
      }
    }

    // --- Wealth sheet ------------------------------------------------------
    const SECTIONS: [
      string,
      string,
      'add' | 'subtract',
      [string, number, number][],
    ][] = [
      [
        'Cash & Bank',
        '#0ea5e9',
        'add',
        [
          ['HDFC Salary', 420000, 9000],
          ['ICICI Joint', 185000, 4000],
          ['SBI Emergency Fund', 600000, 21000],
        ],
      ],
      [
        'Investments',
        '#16a34a',
        'add',
        [
          ['Mutual Funds', 2850000, 62000],
          ['Direct Equity', 940000, 23000],
          ['PPF', 1150000, 14000],
          ['EPF', 1680000, 19000],
          ['NPS', 540000, 8000],
        ],
      ],
      [
        'Property',
        '#f59e0b',
        'add',
        [['Apartment — Whitefield', 14500000, 65000]],
      ],
      [
        'Liabilities',
        '#ef4444',
        'subtract',
        [
          ['Home Loan', 8600000, -48000],
          ['Amex Card outstanding', 42000, 900],
        ],
      ],
    ];

    let sectionOrder = 0;
    for (const [name, color, operation, items] of SECTIONS) {
      const sectionId = await ctx.db.insert('wealth_sections', {
        name,
        color,
        operation,
        order: sectionOrder++,
        ...stamp,
      });

      let itemOrder = 0;
      for (const [itemName, base, drift] of items) {
        const lineItemId = await ctx.db.insert('wealth_line_items', {
          sectionId,
          name: itemName,
          order: itemOrder++,
          ...stamp,
        });

        for (let back = MONTHS_OF_HISTORY - 1; back >= 0; back--) {
          const month = new Date(
            today.getFullYear(),
            today.getMonth() - back,
            1
          );
          const elapsed = MONTHS_OF_HISTORY - 1 - back;
          const noise = between(r, -1, 1) * Math.abs(drift) * 0.25;
          await ctx.db.insert('wealth_entries', {
            lineItemId,
            date: month.getTime(),
            amount: Math.max(0, Math.round(base + drift * elapsed + noise)),
            ...stamp,
          });
        }
      }
    }

    // --- Upload records ----------------------------------------------------
    for (const [fileName, rows, monthsBack] of [
      ['hdfc-statement-q1.csv', 182, 3],
      ['icici-joint-statement.csv', 96, 1],
    ] as const) {
      const at = new Date(
        today.getFullYear(),
        today.getMonth() - monthsBack,
        6
      ).getTime();
      await ctx.db.insert('transaction_uploads', {
        fileName,
        fileSize: rows * 140,
        totalRows: rows,
        uploadedAt: at,
        ...stamp,
        createdAt: at,
        updatedAt: at,
      });
    }

    // --- One edit-history batch, so undo has something to show --------------
    const batchId = `demo-${now}`;
    for (const transactionId of transactionIds.slice(-3)) {
      const transaction = await ctx.db.get(transactionId);
      if (!transaction) continue;
      await ctx.db.insert('transaction_history', {
        transactionId,
        batchId,
        source: 'batch',
        before: { category: 'Shopping', notes: undefined },
        changed: ['category'],
        userId,
        workspaceId,
        createdAt: now,
      });
    }

    // --- AI chats ----------------------------------------------------------
    const CHATS: [string, [string, string][]][] = [
      [
        'Where did the money go last month?',
        [
          ['user', 'Where did most of our money go last month?'],
          [
            'assistant',
            'Rent (₹58,000) and the home loan EMI (₹64,500) are the two biggest line items, together about 44% of spend. Groceries and dining came to roughly ₹31,000, which is ~9% over your budget for those two categories.',
          ],
          ['user', 'Which category is furthest off budget?'],
          [
            'assistant',
            'Shopping. The budget is ₹15,000 and actuals landed near ₹24,000, driven by two large Amazon and IKEA orders mid-month.',
          ],
        ],
      ],
      [
        'Are we on track for the year?',
        [
          ['user', 'Are we saving enough to hit 30% savings rate this year?'],
          [
            'assistant',
            'You are at about 27%. The SIP (₹30,000) and PPF (₹12,500) are steady; the gap is discretionary spend — Travel and Shopping run ~₹18,000/month above plan in the months with trips.',
          ],
        ],
      ],
    ];

    for (const [index, [title, messages]] of CHATS.entries()) {
      const lastMessageAt = now - index * 86400000;
      const chatId = await ctx.db.insert('ai_chats', {
        title,
        model: 'anthropic/claude-sonnet-5',
        lastMessageAt,
        ...stamp,
      });
      for (const [offset, [role, text]] of messages.entries()) {
        await ctx.db.insert('ai_messages', {
          chatId,
          role,
          parts: [{ type: 'text', text }],
          userId,
          workspaceId,
          createdAt: lastMessageAt - (messages.length - offset) * 60000,
        });
      }
    }

    return {
      workspace: workspace.name,
      workspaceId,
      wiped,
      transactions: transactionIds.length,
      months: MONTHS_OF_HISTORY,
    };
  },
});

/** Deletes everything this workspace owns, so a re-seed replaces the demo. */
async function wipe(ctx: any, workspaceId: Id<'workspaces'>) {
  const tables = [
    'transactions',
    'transaction_history',
    'transaction_rules',
    'transaction_uploads',
    'categories',
    'bank_accounts',
    'budgets',
    'wealth_entries',
    'wealth_line_items',
    'wealth_sections',
    'ai_messages',
    'ai_chats',
  ] as const;

  let deleted = 0;
  for (const table of tables) {
    const rows = await ctx.db
      .query(table)
      .withIndex('by_workspaceId', (q: any) => q.eq('workspaceId', workspaceId))
      .collect();
    for (const row of rows) {
      await ctx.db.delete(row._id);
      deleted++;
    }
  }
  return deleted;
}
