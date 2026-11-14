'use client';

import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@kanak/ui';
import { Delete } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

// ponytail: whitelist + Function beats hand-rolled parser; expression is never
// anything but the chars below, so no injection surface.
export function evaluate(expr: string): number | null {
  const cleaned = expr
    .replace(/^\s*=/, '')
    .replace(/[₹,]/g, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    // percent reads as "of", not modulo: 200*5% -> 200*(5/100)
    .replace(/(\d+(?:\.\d+)?)%/g, '($1/100)');
  if (!cleaned.trim()) return null;
  if (!/^[\d+\-*/.()%\s]+$/.test(cleaned)) return null;
  try {
    // biome-ignore lint/security/noGlobalEval: input is whitelisted above
    const result = Function(`"use strict";return (${cleaned})`)() as unknown;
    if (typeof result !== 'number' || !Number.isFinite(result)) return null;
    return result;
  } catch {
    return null;
  }
}

function formatIndian(num: number): string {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(
    num
  );
}

const KEYS = [
  ['7', '8', '9', '÷'],
  ['4', '5', '6', '×'],
  ['1', '2', '3', '−'],
  ['0', '.', '%', '+'],
];

interface CalculatorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialValue: number;
  onSet: (value: number) => void;
}

export function CalculatorModal({
  open,
  onOpenChange,
  initialValue,
  onSet,
}: CalculatorModalProps) {
  const [expr, setExpr] = useState('');

  useEffect(() => {
    if (open) setExpr(initialValue ? String(initialValue) : '');
  }, [open, initialValue]);

  const result = evaluate(expr);

  const append = useCallback((key: string) => {
    setExpr((prev) => prev + key);
  }, []);

  const handleSet = useCallback(() => {
    if (result === null) return;
    onSet(Math.round(result));
    onOpenChange(false);
  }, [result, onSet, onOpenChange]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSet();
        return;
      }
      if (e.key === 'Escape') return;
      if (e.key === 'Backspace') {
        e.preventDefault();
        setExpr((prev) => prev.slice(0, -1));
        return;
      }
      if (/^[\d+\-*/.()%]$/.test(e.key)) {
        e.preventDefault();
        append(e.key);
      }
    },
    [append, handleSet]
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xs" onKeyDown={handleKeyDown}>
        <DialogHeader>
          <DialogTitle>Calculator</DialogTitle>
        </DialogHeader>

        <div className="rounded-md border bg-muted/40 px-3 py-2 text-right">
          <div className="min-h-6 break-all font-mono text-sm text-muted-foreground">
            {expr || '0'}
          </div>
          <div className="min-h-8 text-2xl font-semibold tabular-nums">
            {result === null ? '—' : formatIndian(result)}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2">
          <Button type="button" variant="outline" onClick={() => setExpr('')}>
            C
          </Button>
          <Button type="button" variant="outline" onClick={() => append('(')}>
            (
          </Button>
          <Button type="button" variant="outline" onClick={() => append(')')}>
            )
          </Button>
          <Button
            type="button"
            variant="outline"
            aria-label="Backspace"
            onClick={() => setExpr((prev) => prev.slice(0, -1))}
          >
            <Delete className="size-4" />
          </Button>

          {KEYS.flat().map((key) => (
            <Button
              key={key}
              type="button"
              variant={/[\d.]/.test(key) ? 'secondary' : 'outline'}
              onClick={() => append(key)}
            >
              {key}
            </Button>
          ))}
        </div>

        <Button type="button" disabled={result === null} onClick={handleSet}>
          {result === null ? 'Set' : `Set ${formatIndian(Math.round(result))}`}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
