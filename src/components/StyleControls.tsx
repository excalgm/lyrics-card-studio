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

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          3. Card Style
        </h2>
        <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
          <Palette className="h-3 w-3" />
          Auto-contrast text
        </span>
      </div>

      {/* Aspect ratio presets */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-zinc-300">Aspect ratio</p>
        <div className="grid grid-cols-4 gap-2">
          {ASPECT_OPTIONS.map(({ value, label, hint, icon: Icon }) => {
            const active = config.aspectRatio === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => update({ aspectRatio: value })}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-center transition ${
                  active
                    ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-500/30"
                    : "border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="text-xs font-semibold">{label}</span>
                <span className="text-[10px] opacity-70">{hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Color palette & fill style */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-zinc-300">Color palette</p>
          <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
            {(["solid", "gradient"] as const).map((style) => (
              <button
                key={style}
                type="button"
                onClick={() => update({ backgroundStyle: style })}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium capitalize transition ${
                  config.backgroundStyle === style
                    ? "bg-zinc-800 text-zinc-100"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {style}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {swatches.map((swatch) => {
            const isSelected =
              config.bgColor.toUpperCase() === swatch.bg.toUpperCase();
            return (
              <button
                key={swatch.id}
                type="button"
                title={`${swatch.label} (${swatch.bg})`}
                aria-label={`${swatch.label} color`}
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
                className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition ${
                  isSelected
                    ? "scale-105 border-white ring-2 ring-emerald-400/80 ring-offset-2 ring-offset-zinc-900"
                    : "border-white/15 hover:scale-105 hover:border-white/40"
                }`}
              >
                {isSelected && (
                  <Check
                    className="h-4 w-4 stroke-[3]"
                    style={{ color: swatch.text }}
                  />
                )}
              </button>
            );
          })}

          <label
            title="Pick custom color"
            className="relative flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-zinc-600 bg-zinc-900 text-zinc-300 transition hover:border-zinc-400"
          >
            <input
              type="color"
              value={config.bgColor}
              onChange={(e) => handleCustomColor(e.target.value)}
              aria-label="Custom background color"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
            <span
              className="h-5 w-5 rounded-full border border-white/25"
              style={{ backgroundColor: config.bgColor }}
            />
          </label>
        </div>
      </div>

      {/* Typography & alignment */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <p className="text-xs font-medium text-zinc-300">Font size</p>
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
            {FONT_SIZE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => update({ fontSize: option.value })}
                className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                  config.fontSize === option.value
                    ? "bg-zinc-800 text-zinc-100"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-zinc-300">Alignment</p>
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
            <button
              type="button"
              onClick={() => update({ alignment: "left" })}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                config.alignment === "left"
                  ? "bg-zinc-800 text-zinc-100"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              <AlignLeft className="h-3.5 w-3.5" />
              Left
            </button>
            <button
              type="button"
              onClick={() => update({ alignment: "center" })}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                config.alignment === "center"
                  ? "bg-zinc-800 text-zinc-100"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              <AlignCenter className="h-3.5 w-3.5" />
              Center
            </button>
          </div>
        </div>
      </div>

      {/* Toggles */}
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <label
          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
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
          Rounded corners
        </label>

        {isSpotifyMetadata ? (
          <label
            title="Required by Spotify Design Guidelines for Spotify metadata"
            className="inline-flex cursor-not-allowed items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200/90"
          >
            <input
              type="checkbox"
              checked
              disabled
              readOnly
              className="h-3.5 w-3.5 accent-emerald-500"
            />
            Spotify attribution
          </label>
        ) : (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700">
            <input
              type="checkbox"
              checked={config.showFooter}
              onChange={(e) => update({ showFooter: e.target.checked })}
              className="h-3.5 w-3.5 accent-emerald-500"
            />
            Show footer
          </label>
        )}
      </div>
    </div>
  );
}
