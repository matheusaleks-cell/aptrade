"use client";

import { useEffect, useState } from "react";

/**
 * "fraction": stored/emitted value is 0-1 (e.g. 0.16 for 16%) — matches most *Rate fields.
 * "whole": stored/emitted value is 0-100 as-is (e.g. 16 for 16%) — matches FinancialDistributionRule,
 * ImportLot.expectedMarginPct and the ConfigRulesForm's internal (already-converted) form state.
 */
type PercentScale = "fraction" | "whole";

function toDisplay(stored: number, scale: PercentScale, decimals: number) {
  const display = scale === "fraction" ? stored * 100 : stored;
  return (Number.isFinite(display) ? display : 0).toFixed(decimals).replace(".", ",");
}

function toStored(displayText: string, scale: PercentScale) {
  const normalized = displayText.replace(/[^\d,.-]/g, "").replace(",", ".");
  const display = parseFloat(normalized);
  const safe = Number.isFinite(display) ? display : 0;
  return scale === "fraction" ? safe / 100 : safe;
}

interface PercentInputProps {
  /** When provided, renders a hidden input so native FormData-based forms keep working. */
  name?: string;
  /** Controlled mode: current value in the unit defined by `scale`. */
  value?: number;
  /** Uncontrolled mode initial value. */
  defaultValue?: number;
  onChange?: (value: number) => void;
  scale?: PercentScale;
  decimals?: number;
  className?: string;
  placeholder?: string;
  required?: boolean;
  id?: string;
}

export function PercentInput({
  name,
  value,
  defaultValue,
  onChange,
  scale = "fraction",
  decimals = 2,
  className,
  placeholder,
  required,
  id,
}: PercentInputProps) {
  const isControlled = value !== undefined;
  const [text, setText] = useState(() =>
    toDisplay(isControlled ? value! : defaultValue ?? 0, scale, decimals)
  );
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (isControlled && !focused) setText(toDisplay(value ?? 0, scale, decimals));
  }, [isControlled, value, focused, scale, decimals]);

  const storedValue = toStored(text, scale);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/[^\d,.-]/g, "");
    setText(raw);
    onChange?.(toStored(raw, scale));
  }

  function handleBlur() {
    setFocused(false);
    setText(toDisplay(storedValue, scale, decimals));
  }

  return (
    <>
      <div className="relative">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          value={text}
          onChange={handleChange}
          onFocus={() => setFocused(true)}
          onBlur={handleBlur}
          className={`${className ?? ""} pr-7`}
          placeholder={placeholder}
          required={required}
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-400">
          %
        </span>
      </div>
      {name && <input type="hidden" name={name} value={storedValue} />}
    </>
  );
}
