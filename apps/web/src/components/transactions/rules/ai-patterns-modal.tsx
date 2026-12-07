'use client';

import { api } from '@kanak/convex/src/_generated/api';
import type { Transaction } from '@kanak/shared';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Spinner,
} from '@kanak/ui';
import { IconPlus } from '@tabler/icons-react';
import { useAction } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useEffect, useMemo, useRef, useState } from 'react';

type SuggestedPattern = FunctionReturnType<
  typeof api.aiRules.suggestPatterns
>[number];

interface AiPatternsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedTransactions: Transaction[];
  onCreateRule: (pattern: SuggestedPattern) => void;
}

export function AiPatternsModal({
  open,
  onOpenChange,
  selectedTransactions,
  onCreateRule,
}: AiPatternsModalProps) {
  const suggestPatterns = useAction(api.aiRules.suggestPatterns);
  const [patterns, setPatterns] = useState<SuggestedPattern[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Kept across close/reopen so returning from the rule modal does not call
  // the AI again. A different selection starts over.
  const selectionKey = selectedTransactions.map((t) => t.id).join(',');
  const fetchedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!open || fetchedFor.current === selectionKey) return;
    fetchedFor.current = selectionKey;
    setPatterns(null);
    setError(null);
    suggestPatterns({
      transactions: selectedTransactions.map((t) => ({
        description: t.description,
        type: t.type,
        amount: t.amount,
      })),
    })
      .then((result) => {
        if (fetchedFor.current === selectionKey) setPatterns(result);
      })
      .catch((e: unknown) => {
        if (fetchedFor.current !== selectionKey) return;
        fetchedFor.current = null; // let the next open retry
        setError(e instanceof Error ? e.message : 'Something went wrong');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selectionKey]);

  // A transaction is bucketed when at least one pattern matches it, the same
  // case-insensitive contains test the server used to count matches.
  const bucketed = useMemo(() => {
    if (!patterns) return 0;
    const keys = patterns.map((p) => p.pattern.toLowerCase());
    return selectedTransactions.filter((t) => {
      const d = t.description.toLowerCase();
      return keys.some((k) => d.includes(k));
    }).length;
  }, [patterns, selectedTransactions]);
  const pending = selectedTransactions.length - bucketed;

  // Every selected transaction each pattern matches, for the expandable table.
  const matchesByPattern = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const p of patterns ?? []) {
      const key = p.pattern.toLowerCase();
      map.set(
        p.pattern,
        selectedTransactions.filter((t) =>
          t.description.toLowerCase().includes(key)
        )
      );
    }
    return map;
  }, [patterns, selectedTransactions]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>AI patterns</DialogTitle>
          <DialogDescription>
            Recurring text found across the {selectedTransactions.length}{' '}
            selected transactions.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[70vh] overflow-y-auto">
          {error ? (
            <div className="flex flex-col items-center gap-3 py-10 text-sm">
              <p className="text-destructive">{error}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
              >
                Close
              </Button>
            </div>
          ) : patterns === null ? (
            <div className="flex flex-col items-center gap-3 py-10 text-sm text-muted-foreground">
              <Spinner />
              Looking for patterns…
            </div>
          ) : patterns.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No recurring patterns in this selection. Try selecting more
              transactions.
            </p>
          ) : (
            <>
              <div className="mb-2 flex gap-2 text-sm">
                <div className="flex-1 rounded-md border px-3 py-2">
                  <div className="text-muted-foreground">Bucketed</div>
                  <div className="text-lg font-semibold">
                    {bucketed}{' '}
                    <span className="text-sm font-normal text-muted-foreground">
                      of {selectedTransactions.length}
                    </span>
                  </div>
                </div>
                <div className="flex-1 rounded-md border px-3 py-2">
                  <div className="text-muted-foreground">Still pending</div>
                  <div className="text-lg font-semibold">{pending}</div>
                </div>
              </div>
              <ul className="divide-y">
                {patterns.map((p) => (
                  <li key={p.pattern} className="py-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium">{p.label}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant="secondary">
                          {p.matchCount} of {selectedTransactions.length}
                        </Badge>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onCreateRule(p)}
                        >
                          <IconPlus className="h-4 w-4" />
                          Create rule
                        </Button>
                      </div>
                    </div>
                    <code className="inline-block rounded bg-muted px-1.5 py-0.5 text-xs">
                      {p.pattern}
                    </code>
                    {p.reason && (
                      <p className="text-sm text-muted-foreground">
                        {p.reason}
                      </p>
                    )}
                    <details className="group">
                      <summary className="cursor-pointer select-none text-sm text-muted-foreground hover:text-foreground">
                        <span className="group-open:hidden">Show</span>
                        <span className="hidden group-open:inline">
                          Hide
                        </span>{' '}
                        {matchesByPattern.get(p.pattern)?.length ?? 0}{' '}
                        transactions
                      </summary>
                      <PatternTransactions
                        transactions={matchesByPattern.get(p.pattern) ?? []}
                      />
                    </details>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
});

function PatternTransactions({
  transactions,
}: {
  transactions: Transaction[];
}) {
  return (
    <div className="mt-2 rounded-md border overflow-x-auto">
      <table className="w-full text-xs">
        <thead className="bg-muted/50 text-muted-foreground">
          <tr className="text-left">
            <th className="px-2 py-1.5 font-medium whitespace-nowrap">Date</th>
            <th className="px-2 py-1.5 font-medium">Type</th>
            <th className="px-2 py-1.5 font-medium text-right">Amount</th>
            <th className="px-2 py-1.5 font-medium">Account</th>
            <th className="px-2 py-1.5 font-medium">Category</th>
            <th className="px-2 py-1.5 font-medium">Description</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {transactions.map((t) => (
            <tr key={t.id} className="align-top">
              <td className="px-2 py-1.5 whitespace-nowrap">
                {new Date(t.date).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </td>
              <td className="px-2 py-1.5 capitalize">{t.type}</td>
              <td
                className={`px-2 py-1.5 text-right whitespace-nowrap tabular-nums ${
                  t.type === 'debit' ? 'text-red-600' : 'text-green-600'
                }`}
              >
                {t.type === 'debit' ? '-' : '+'}
                {inr.format(t.amount)}
              </td>
              <td className="px-2 py-1.5 whitespace-nowrap">{t.bankAccount}</td>
              <td className="px-2 py-1.5 whitespace-nowrap text-muted-foreground">
                {t.category ?? '—'}
              </td>
              <td className="px-2 py-1.5 break-all">{t.description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
