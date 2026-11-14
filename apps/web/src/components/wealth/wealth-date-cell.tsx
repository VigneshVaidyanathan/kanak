'use client';

import { Input } from '@kanak/ui';
import { Calculator } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { CalculatorModal, evaluate } from './calculator-modal';

interface WealthDateCellProps {
  lineItemId: string;
  date: Date;
  value: number;
  updatedAt: string | null;
  onChange: (value: number) => void;
}

export function WealthDateCell({
  value,
  updatedAt,
  onChange,
}: WealthDateCellProps) {
  // Format number in Indian currency format (e.g., 1234567 -> 12,34,567)
  const formatIndianCurrency = useCallback((num: number): string => {
    if (num === 0) return '0';
    const numStr = Math.floor(num).toString();
    const lastThree = numStr.slice(-3);
    const otherNumbers = numStr.slice(0, -3);
    if (otherNumbers !== '') {
      return (
        otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + lastThree
      );
    }
    return lastThree;
  }, []);

  // Parse formatted string back to number
  const parseFormattedValue = useCallback((formattedValue: string): number => {
    // Strip ₹, commas, spaces and anything else pasted in
    const cleaned = formattedValue.replace(/[^\d.-]/g, '');
    const num = parseFloat(cleaned) || 0;
    return Math.floor(num); // Ensure integer
  }, []);

  const [localValue, setLocalValue] = useState<string>(
    formatIndianCurrency(value || 0)
  );
  const [isFocused, setIsFocused] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);

  // Update local value when prop value changes (e.g., when data loads from API)
  useEffect(() => {
    if (!isFocused) {
      setLocalValue(formatIndianCurrency(value || 0));
    }
  }, [value, formatIndianCurrency, isFocused]);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const inputValue = e.target.value;
      setLocalValue(inputValue);

      // Formulas (=10+20) only commit on blur, not on every keystroke
      if (inputValue.trimStart().startsWith('=')) return;

      // Parse the value, defaulting to 0 if empty or invalid
      const numValue = parseFormattedValue(inputValue);
      onChange(numValue);
    },
    [onChange, parseFormattedValue]
  );

  const handleFocus = useCallback(() => {
    setIsFocused(true);
    // Show raw number when focused for easier editing
    const numValue = parseFormattedValue(localValue);
    setLocalValue(numValue.toString());
  }, [localValue, parseFormattedValue]);

  const handleBlur = useCallback(() => {
    setIsFocused(false);
    // Format on blur; "=10+20" and "10+20" evaluate, anything else falls back
    const evaluated = evaluate(localValue);
    const numValue =
      evaluated === null
        ? parseFormattedValue(localValue)
        : Math.round(evaluated);
    setLocalValue(formatIndianCurrency(numValue));
    onChange(numValue);
  }, [localValue, formatIndianCurrency, parseFormattedValue, onChange]);

  return (
    <div className="flex flex-col gap-1">
      <div className="group relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground pointer-events-none">
          ₹
        </span>
        <Input
          type="text"
          value={localValue}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          className="h-8 text-sm pl-7 pr-8"
          placeholder="0"
          inputMode="numeric"
        />
        <button
          type="button"
          aria-label="Open calculator"
          onClick={() => setCalcOpen(true)}
          className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
        >
          <Calculator className="size-4" />
        </button>
      </div>
      <CalculatorModal
        open={calcOpen}
        onOpenChange={setCalcOpen}
        initialValue={parseFormattedValue(localValue)}
        onSet={(next) => {
          setLocalValue(formatIndianCurrency(next));
          onChange(next);
        }}
      />
      {/* {updatedAt && (
        <span className='text-xs text-muted-foreground'>
          {formatUpdatedAt(updatedAt)}
        </span> */}
      {/* )} */}
    </div>
  );
}
