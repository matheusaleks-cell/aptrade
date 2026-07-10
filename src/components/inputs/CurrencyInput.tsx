"use client";

import { useEffect, useState } from "react";

const FORMATTERS: Record<"BRL" | "USD", Intl.NumberFormat> = {
  BRL: new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }),
  USD: new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }),
};

function centsToDisplay(cents: number, currency: "BRL" | "USD") {
  return FORMATTERS[currency].format(cents / 100);
}

interface CurrencyInputProps {
  /** When provided, renders a hidden input so native FormData-based forms keep working. */
  name?: string;
  /** Controlled mode: current value in absolute units (e.g. 1234.56). */
  value?: number;
  /** Uncontrolled mode initial value. */
  defaultValue?: number;
  onChange?: (value: number) => void;
  currency?: "BRL" | "USD";
  className?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  id?: string;
}

export function CurrencyInput({
  name,
  value,
  defaultValue,
  onChange,
  currency = "BRL",
  className,
  placeholder,
  required,
  disabled,
  id,
}: CurrencyInputProps) {
  const isControlled = value !== undefined;
  const [cents, setCents] = useState(() =>
    Math.round((isControlled ? value! : defaultValue ?? 0) * 100)
  );

  useEffect(() => {
    if (isControlled) setCents(Math.round((value ?? 0) * 100));
  }, [isControlled, value]);

  function handleInput(e: React.ChangeEvent<HTMLInputElement>) {
    const digits = e.target.value.replace(/\D/g, "");
    const nextCents = digits ? parseInt(digits, 10) : 0;
    setCents(nextCents);
    onChange?.(nextCents / 100);
  }

  return (
    <>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        value={centsToDisplay(cents, currency)}
        onChange={handleInput}
        className={className}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
      />
      {name && <input type="hidden" name={name} value={cents / 100} />}
    </>
  );
}
