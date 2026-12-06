"use client";

import { Search, X } from "lucide-react";
import { useRef, useState, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

type SearchBarProps = Omit<ComponentProps<"input">, "type" | "onChange" | "value"> & {
  label: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
};

/** Rounded search field with a clear button. Submits with its parent form. */
export function SearchBar({ label, defaultValue = "", onValueChange, className, ...props }: SearchBarProps) {
  const [value, setValue] = useState(defaultValue);
  const inputRef = useRef<HTMLInputElement>(null);

  const update = (next: string) => {
    setValue(next);
    onValueChange?.(next);
  };

  return (
    <div className={cn("relative", className)}>
      <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-subtle" />
      <input
        ref={inputRef}
        type="search"
        aria-label={label}
        value={value}
        onChange={(event) => update(event.target.value)}
        className={cn(
          "h-12 w-full rounded-full border border-line-strong bg-surface pl-12 pr-12 text-base text-ink shadow-soft",
          "placeholder:text-ink-subtle transition-[border-color,box-shadow] duration-150",
          "focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15",
          "[&::-webkit-search-cancel-button]:hidden",
        )}
        {...props}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            update("");
            inputRef.current?.focus();
          }}
          className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-ink-subtle hover:bg-sunken hover:text-ink"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}
