"use client";

import {
  AlignCenter,
  AlignLeft,
  Check,
  Palette,
  RectangleHorizontal,
  RectangleVertical,
  Square,
  Sparkles,
} from "lucide-react";
import type {
  CardAspectRatio,
  CardConfig,
  FontSizePreset,
  PaletteSwatch,
} from "@/lib/types";
import { deriveGradientStop } from "@/lib/card/colors";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/registry";

const SWATCH_LABEL_KEYS: Record<string, MessageKey> = {
  vibrant: "style.swatches.vibrant",
  deep: "style.swatches.deep",
  accent: "style.swatches.accent",
  pastel: "style.swatches.pastel",
  "dark-neutral": "style.swatches.dark-neutral",
  "light-minimal": "style.swatches.light-minimal",
};

interface StyleControlsProps {
  swatches: PaletteSwatch[];
  config: CardConfig;
  onChange: (next: CardConfig) => void;
  isSpotifyMetadata?: boolean;
}

const ASPECT_OPTIONS: Array<{
  value: CardAspectRatio;
  label: string;
  hint: string;
  icon: typeof Square;
}> = [
  { value: "auto", label: "Auto", hint: "Dynamic height", icon: Sparkles },
  { value: "1:1", label: "1:1", hint: "1080×1080", icon: Square },
  { value: "9:16", label: "9:16", hint: "Stories", icon: RectangleVertical },
  { value: "16:9", label: "16:9", hint: "Widescreen", icon: RectangleHorizontal },
];

const FONT_SIZE_OPTIONS: Array<{ value: FontSizePreset; label: string }> = [
  { value: "auto", label: "Auto" },
  { value: "sm", label: "S" },
  { value: "md", label: "M" },
  { value: "lg", label: "L" },
];

export function StyleControls({
  swatches,
  config,
  onChange,
  isSpotifyMetadata = false,
}: StyleControlsProps) {
  const { t } = useI18n();
  const update = (patch: Partial<CardConfig>) => {
    onChange({ ...config, ...patch });
  };

  const handleCustomColor = (hex: string) => {
    const normalized = hex.toUpperCase();
    update({
      bgColor: normalized,
      secondaryBgColor: deriveGradientStop(normalized),
    });
  };

  const isAutoRatio = config.aspectRatio === "auto";

  const aspectOptions = ASPECT_OPTIONS.map((option) => {
    switch (option.value) {
      case "auto":
        return {
          ...option,
          label: t("style.aspectAuto"),
          hint: t("style.aspectAutoHint"),
        };
      case "1:1":
        return { ...option, hint: t("style.aspectSquareHint") };
      case "9:16":
        return { ...option, hint: t("style.aspectStoriesHint") };
      case "16:9":
        return { ...option, hint: t("style.aspectWideHint") };
    }
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          {t("style.heading")}
        </h2>
        <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
          <Palette className="h-3 w-3" aria-hidden="true" />
          {t("style.autoContrast")}
        </span>
      </div>

      {/* Aspect ratio presets */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-zinc-300">
          {t("style.aspectRatio")}
        </p>
        <div className="grid grid-cols-4 gap-2">
          {aspectOptions.map(({ value, label, hint, icon: Icon }) => {
            const active = config.aspectRatio === value;
            return (
              <button
                key={value}
                type="button"
                data-pressable
                aria-pressed={active}
                onClick={() => update({ aspectRatio: value })}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-center transition-[transform,background-color,border-color,color,box-shadow] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 active:scale-[0.97] ${
                  active
                    ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-500/30"
                    : "border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs font-semibold">{label}</span>
                <span className="text-[10px] opacity-75">{hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Color palette & fill style */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-zinc-300">
            {t("style.colorPalette")}
          </p>
          <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
            {(["solid", "gradient"] as const).map((style) => {
              const active = config.backgroundStyle === style;
              return (
                <button
                  key={style}
                  type="button"
                  data-pressable
                  aria-pressed={active}
                  onClick={() => update({ backgroundStyle: style })}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 active:scale-[0.96] ${
                    active
                      ? "bg-zinc-800 text-zinc-100"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  {style === "solid"
                    ? t("style.fillSolid")
                    : t("style.fillGradient")}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {swatches.map((swatch) => {
            const isSelected =
              config.bgColor.toUpperCase() === swatch.bg.toUpperCase();
            const labelKey = SWATCH_LABEL_KEYS[swatch.id];
            const swatchLabel = labelKey ? t(labelKey) : swatch.label;
            return (
              <button
                key={swatch.id}
                type="button"
                data-pressable
                aria-pressed={isSelected}
                title={`${swatchLabel} (${swatch.bg})`}
                aria-label={t("style.swatchAriaLabel", { label: swatchLabel })}
                onClick={() =>
                  update({
                    bgColor: swatch.bg,
                    secondaryBgColor: swatch.secondaryBg,
                  })
                }
                style={{
                  background:
                    config.backgroundStyle === "gradient"
                      ? `linear-gradient(135deg, ${swatch.bg}, ${swatch.secondaryBg})`
                      : swatch.bg,
                }}
                className={`swatch-btn relative flex h-10 w-10 items-center justify-center rounded-full border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/90 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900 active:scale-95 ${
                  isSelected
                    ? "border-white ring-2 ring-emerald-400/80 ring-offset-2 ring-offset-zinc-900"
                    : "border-white/15 hover:border-white/40"
                }`}
              >
                {isSelected && (
                  <Check
                    className="h-4 w-4 stroke-[3]"
                    style={{ color: swatch.text }}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}

          <label
            title={t("style.customColorTitle")}
            className="swatch-btn relative flex h-10 w-10 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-zinc-600 bg-zinc-900 text-zinc-300 hover:border-zinc-400 focus-within:ring-2 focus-within:ring-emerald-400/90 focus-within:ring-offset-2 focus-within:ring-offset-zinc-900"
          >
            <input
              type="color"
              value={config.bgColor}
              onChange={(e) => handleCustomColor(e.target.value)}
              aria-label={t("style.customColorAriaLabel")}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
            <span
              className="h-5 w-5 rounded-full border border-white/25"
              style={{ backgroundColor: config.bgColor }}
              aria-hidden="true"
            />
          </label>
        </div>
      </div>

      {/* Typography & alignment */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <p className="text-xs font-medium text-zinc-300">
            {t("style.fontSize")}
          </p>
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
            {FONT_SIZE_OPTIONS.map((option) => {
              const active = config.fontSize === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  data-pressable
                  aria-pressed={active}
                  onClick={() => update({ fontSize: option.value })}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 active:scale-[0.96] ${
                    active
                      ? "bg-zinc-800 text-zinc-100"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  {option.value === "auto" ? t("style.fontAuto") : option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-zinc-300">
            {t("style.alignment")}
          </p>
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
            <button
              type="button"
              data-pressable
              aria-pressed={config.alignment === "left"}
              onClick={() => update({ alignment: "left" })}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 active:scale-[0.96] ${
                config.alignment === "left"
                  ? "bg-zinc-800 text-zinc-100"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              <AlignLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {t("style.alignLeft")}
            </button>
            <button
              type="button"
              data-pressable
              aria-pressed={config.alignment === "center"}
              onClick={() => update({ alignment: "center" })}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 active:scale-[0.96] ${
                config.alignment === "center"
                  ? "bg-zinc-800 text-zinc-100"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              <AlignCenter className="h-3.5 w-3.5" aria-hidden="true" />
              {t("style.alignCenter")}
            </button>
          </div>
        </div>
      </div>

      {/* Toggles */}
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <label
          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors duration-150 ease-[var(--ease-out)] focus-within:ring-2 focus-within:ring-emerald-400/80 ${
            isAutoRatio
              ? "cursor-pointer border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-700"
              : "cursor-not-allowed border-zinc-800/60 bg-zinc-950/30 text-zinc-600"
          }`}
        >
          <input
            type="checkbox"
            checked={config.roundedCorners}
            disabled={!isAutoRatio}
            onChange={(e) => update({ roundedCorners: e.target.checked })}
            className="h-3.5 w-3.5 accent-emerald-500"
          />
          {t("style.roundedCorners")}
        </label>

        {isSpotifyMetadata ? (
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-not-allowed items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200/90">
              <input
                type="checkbox"
                checked
                disabled
                readOnly
                className="h-3.5 w-3.5 accent-emerald-500"
              />
              {t("style.spotifyAttribution")}
            </label>
            <span className="text-[11px] text-zinc-500">
              {t("style.spotifyWatermarkNote")}
            </span>
          </div>
        ) : (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors duration-150 ease-[var(--ease-out)] hover:border-zinc-700 focus-within:ring-2 focus-within:ring-emerald-400/80">
            <input
              type="checkbox"
              checked={config.showFooter}
              onChange={(e) => update({ showFooter: e.target.checked })}
              className="h-3.5 w-3.5 accent-emerald-500"
            />
            {t("style.showFooter")}
          </label>
        )}
      </div>
    </div>
  );
}
