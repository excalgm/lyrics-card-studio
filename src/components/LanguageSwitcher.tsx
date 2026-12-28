"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { LocaleCode } from "@/lib/i18n/registry";

export function LanguageSwitcher() {
  const { locale, setLocale, t, locales } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeLocale =
    locales.find((entry) => entry.code === locale) ?? locales[0];

  useEffect(() => {
    if (!isOpen) return;

    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleSelect = (next: LocaleCode) => {
    setLocale(next);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        data-pressable
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={t("language.switchLanguage")}
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900/90 px-2.5 py-1 text-xs font-medium text-zinc-300 transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] hover:border-zinc-700 hover:bg-zinc-800/90 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 active:scale-[0.97]"
      >
        <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span translate="no">{activeLocale.shortLabel}</span>
        <ChevronDown
          className={`h-3 w-3 shrink-0 transition-transform duration-150 ease-[var(--ease-out)] ${
            isOpen ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label={t("language.label")}
          className="dropdown-popover absolute right-0 top-[calc(100%+8px)] z-40 min-w-[152px] rounded-xl border border-zinc-800 bg-zinc-950/95 p-1 shadow-2xl backdrop-blur-lg"
        >
          {locales.map((entry) => {
            const isSelected = entry.code === locale;
            return (
              <button
                key={entry.code}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => handleSelect(entry.code)}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-[background-color,color] duration-120 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 ${
                  isSelected
                    ? "bg-emerald-500/15 text-emerald-200"
                    : "text-zinc-300 hover:bg-zinc-800/80 hover:text-zinc-100"
                }`}
              >
                <span translate="no">{entry.label}</span>
                {isSelected && (
                  <Check
                    className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
