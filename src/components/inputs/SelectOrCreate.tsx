"use client";

import { useEffect, useState } from "react";

const CREATE = "__cadastrar__";

/**
 * Lista com todas as opções já cadastradas e, no fim, "+ Cadastrar outro…",
 * que troca para um campo de texto livre. Diferente de <datalist>, a lista
 * não some quando já há um valor escolhido.
 */
export function SelectOrCreate({
  options,
  value,
  onChange,
  placeholder = "Selecione",
  createLabel = "+ Cadastrar outro…",
  newPlaceholder = "Digite o novo valor",
  className = "",
}: {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  createLabel?: string;
  newPlaceholder?: string;
  className?: string;
}) {
  const known = options.includes(value);
  const [creating, setCreating] = useState(!!value && !known);

  // Valor vindo de fora (ex.: simulação carregada) que não está na lista → modo cadastro
  useEffect(() => {
    if (value && !options.includes(value)) setCreating(true);
  }, [value, options]);

  if (creating) {
    return (
      <div className="space-y-1">
        <input
          autoFocus={!value}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={newPlaceholder}
          className={className}
        />
        <button
          type="button"
          onClick={() => {
            setCreating(false);
            onChange("");
          }}
          className="text-[11px] font-semibold text-gray-500 hover:text-gray-800 cursor-pointer"
        >
          ← Escolher da lista
        </button>
      </div>
    );
  }

  return (
    <select
      value={known ? value : ""}
      onChange={(e) => {
        if (e.target.value === CREATE) {
          setCreating(true);
          onChange("");
        } else {
          onChange(e.target.value);
        }
      }}
      className={className}
    >
      <option value="">{placeholder}</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
      <option value={CREATE}>{createLabel}</option>
    </select>
  );
}
