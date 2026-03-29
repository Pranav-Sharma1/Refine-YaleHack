import { useState } from "react";
import { Leaf, Loader2, Bot } from "lucide-react";
import {
  formatKraterIndexSuggestion,
  type RecommendedModel,
} from "@shared/engine/modelRouter";

export type EcoWidgetProps = {
  tokensSaved: number;
  whSaved: number;
  suggestions: string[];
  recommendedModel: RecommendedModel | null;
  isAlreadyOptimized: boolean;
  showHighEnergyWarning: boolean;
  onApply: () => void;
  onDismiss: () => void;
  onEcoSwap: () => void;
};

export function EcoPromptWidget({
  tokensSaved,
  whSaved,
  suggestions,
  recommendedModel,
  isAlreadyOptimized,
  showHighEnergyWarning,
  onApply,
  onDismiss,
  onEcoSwap,
}: EcoWidgetProps) {
  const [redirecting, setRedirecting] = useState(false);
  const whRounded = Math.round(whSaved * 1000) / 1000;

  const handleEcoSwap = async () => {
    setRedirecting(true);
    await onEcoSwap();
  };

  return (
    <div
      className="eco-pointer-events-auto eco-rounded-xl eco-border eco-border-slate-600/80 eco-bg-slate-900/95 eco-px-4 eco-py-3 eco-shadow-2xl eco-shadow-black/40 eco-backdrop-blur-md"
      style={{ zIndex: 2147483647 }}
    >
      {showHighEnergyWarning && !isAlreadyOptimized ? (
        <div
          className="eco-mb-3 eco-rounded-lg eco-bg-amber-500/15 eco-px-2.5 eco-py-2 eco-text-center eco-text-xs eco-font-semibold eco-text-amber-200 eco-ring-1 eco-ring-amber-400/40 eco-animate-eco-warn-flash"
          role="status"
        >
          ⚠️ High-Energy Model detected for a simple task.
        </div>
      ) : null}

      <div className="eco-mb-2 eco-flex eco-items-start eco-gap-3">
        <div
          className={`eco-mt-0.5 eco-flex eco-h-9 eco-w-9 eco-shrink-0 eco-items-center eco-justify-center eco-rounded-lg ${
            isAlreadyOptimized
              ? "eco-bg-emerald-500/20 eco-ring-1 eco-ring-emerald-400/50"
              : "eco-bg-orange-500/15 eco-ring-1 eco-ring-orange-400/40"
          } ${isAlreadyOptimized ? "eco-animate-eco-leaf-glow" : ""}`}
        >
          <Leaf
            className={`eco-h-5 eco-w-5 ${
              isAlreadyOptimized
                ? "eco-text-emerald-400"
                : "eco-text-orange-500"
            }`}
            strokeWidth={2.25}
            aria-hidden
          />
        </div>
        <div className="eco-min-w-0 eco-flex-1">
          <p className="eco-text-sm eco-font-semibold eco-tracking-tight eco-text-slate-50">
            {isAlreadyOptimized
              ? "Eco-Certified"
              : `EcoPrompt: Save ${tokensSaved} tokens & ${whRounded} Wh.`}
          </p>
          {isAlreadyOptimized ? (
            <p className="eco-mt-1 eco-text-xs eco-font-medium eco-text-emerald-300">
              🌿 Eco-Certified Prompt: Minimal Carbon Footprint.
            </p>
          ) : (
            <p className="eco-mt-1 eco-text-xs eco-leading-relaxed eco-text-slate-400">
              {redirecting
                ? "Lava Agent: teleporting intent and preparing send…"
                : "Greener prompting cuts API cost and energy before you send."}
            </p>
          )}
        </div>
      </div>

      {recommendedModel && !isAlreadyOptimized ? (
        <div className="eco-mb-3 eco-rounded-lg eco-bg-emerald-500/10 eco-px-2.5 eco-py-2 eco-ring-1 eco-ring-emerald-500/30">
          <p className="eco-text-[11px] eco-font-medium eco-leading-snug eco-text-emerald-100">
            {formatKraterIndexSuggestion(recommendedModel)}
          </p>
        </div>
      ) : null}

      {suggestions.length > 0 && !isAlreadyOptimized ? (
        <ul className="eco-mb-3 eco-space-y-1 eco-border-t eco-border-slate-700/80 eco-pt-2 eco-text-xs eco-text-slate-300">
          {suggestions.map((s) => (
            <li key={s} className="eco-flex eco-gap-2">
              <span className="eco-text-orange-400" aria-hidden>
                •
              </span>
              <span>{s}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="eco-flex eco-flex-wrap eco-gap-2">
        {!isAlreadyOptimized && (
          <>
            <button
              type="button"
              onClick={onApply}
              className="eco-inline-flex eco-items-center eco-justify-center eco-rounded-lg eco-bg-orange-500 eco-px-3 eco-py-1.5 eco-text-xs eco-font-semibold eco-text-white eco-shadow-sm eco-transition hover:eco-bg-orange-600"
            >
              Apply Optimizations
            </button>

            {recommendedModel ? (
              <button
                type="button"
                onClick={() => void handleEcoSwap()}
                disabled={redirecting}
                className="eco-inline-flex eco-items-center eco-justify-center eco-rounded-lg eco-border eco-border-emerald-500/60 eco-bg-emerald-500/15 eco-px-3 eco-py-1.5 eco-text-xs eco-font-semibold eco-text-emerald-50 eco-transition hover:eco-bg-emerald-500/25"
              >
                {redirecting ? (
                  <Loader2 className="eco-mr-1.5 eco-h-3 eco-w-3 eco-animate-spin" />
                ) : (
                  <Bot className="eco-mr-1.5 eco-h-3 eco-w-3" />
                )}
                {redirecting
                  ? "Teleporting…"
                  : `Eco-Swap & Send → ${recommendedModel.name}`}
              </button>
            ) : null}
          </>
        )}

        <button
          type="button"
          onClick={onDismiss}
          className="eco-inline-flex eco-items-center eco-justify-center eco-rounded-lg eco-border eco-border-slate-600 eco-bg-transparent eco-px-3 eco-py-1.5 eco-text-xs eco-font-medium eco-text-slate-200 eco-transition hover:eco-bg-slate-800"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
