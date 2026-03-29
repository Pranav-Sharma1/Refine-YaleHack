import { useCallback, useEffect, useMemo, useState } from "react";
import {
  analyzePrompt,
  computeQualityRetentionIndex,
  countPromptTokens,
  type QualityRetentionIndex,
} from "../../engine/analyzer";
import { buildOrchestrationSavingsDelta } from "../../utils/ecoMetrics";
import { DEFAULT_GRID_G_PER_KWH } from "../../utils/calculator";
import { HARDWARE_COEFFICIENT } from "../../utils/ecoMetrics";
import { addSiteSessionDelta, loadSiteSessionTotals } from "../lib/siteTotals";
import type {
  EcoAggregateTotals,
  OptimizationSavingsDelta,
} from "../../utils/calculator";

type Props = {
  persistSessionTotals?: boolean;
};

export function PromptRefiner({ persistSessionTotals = true }: Props) {
  const [draft, setDraft] = useState("");
  const [optimized, setOptimized] = useState<string | null>(null);
  const [delta, setDelta] = useState<OptimizationSavingsDelta | null>(null);
  const [origTok, setOrigTok] = useState(0);
  const [optTok, setOptTok] = useState(0);
  const [qualityIndex, setQualityIndex] = useState<QualityRetentionIndex | null>(
    null,
  );
  const [sessionTotals, setSessionTotals] = useState<EcoAggregateTotals>(() =>
    loadSiteSessionTotals(),
  );

  const refreshSessionTotals = useCallback(() => {
    setSessionTotals(loadSiteSessionTotals());
  }, []);

  useEffect(() => {
    refreshSessionTotals();
    window.addEventListener("ecoprompt-site-totals-changed", refreshSessionTotals);
    return () =>
      window.removeEventListener(
        "ecoprompt-site-totals-changed",
        refreshSessionTotals,
      );
  }, [refreshSessionTotals]);

  const runRefine = () => {
    const t = draft.trim();
    if (!t) {
      setOptimized(null);
      setDelta(null);
      setQualityIndex(null);
      return;
    }
    const result = analyzePrompt(draft);
    const oTok = countPromptTokens(result.optimizedText);
    const iTok = countPromptTokens(draft);
    setOrigTok(iTok);
    setOptTok(oTok);
    setOptimized(result.optimizedText);

    const d = buildOrchestrationSavingsDelta(
      iTok,
      draft,
      oTok,
      result.optimizedText,
      DEFAULT_GRID_G_PER_KWH,
      HARDWARE_COEFFICIENT.blackwell_2026,
    );
    setDelta(d);
    setQualityIndex(
      computeQualityRetentionIndex(draft, result.optimizedText),
    );

    if (
      persistSessionTotals &&
      (d.tokensSaved > 0 || d.outputTokensSaved > 0)
    ) {
      addSiteSessionDelta(d);
    }
  };

  const maxTok = useMemo(
    () => Math.max(origTok, optTok, 1),
    [origTok, optTok],
  );

  const copyOutput = () => {
    if (optimized) {
      void navigator.clipboard.writeText(optimized);
    }
  };

  const sessionMoney = sessionTotals.totalMoneySaved.toFixed(4);
  const sessionTokens = Math.round(sessionTotals.totalTokensSaved);

  return (
    <section className="refine-playground" id="try" aria-labelledby="refine-playground-heading">
      <div className="refine-playground-shell">
        <header className="refine-playground-head">
          <p className="refine-playground-eyebrow">Compression playground</p>
          <h2 className="refine-playground-title" id="refine-playground-heading">
            Try the refiner
          </h2>
          <p className="refine-playground-lede">
            Paste a verbose prompt, get a lean one — same tokenizer, energy model,
            and <a href="#quality">quality retention index</a> as the extension.
          </p>
        </header>

        <div className="refine-playground-savings">
          <p className="refine-playground-savings-kicker">This page · session</p>
          <p className="refine-playground-savings-line">
            Refinement has saved you{" "}
            <span className="refine-playground-savings-money">
              +${sessionMoney}
            </span>{" "}
            across{" "}
            <span className="refine-playground-savings-tokens">
              {sessionTokens.toLocaleString()}
            </span>{" "}
            input tokens
          </p>
          <p className="refine-playground-savings-note">
            Modeled API spend avoided at $0.005 / 1K input tokens pruned (not your
            provider bill).
          </p>
        </div>

        <div className="refine-playground-grid">
        <div className="refine-playground-panel refine-playground-panel--input">
          <label className="refine-playground-label" htmlFor="refine-draft-input">
            enter prompt
          </label>
          <div className="refine-playground-panel-inner">
            <textarea
              id="refine-draft-input"
              className="refine-playground-textarea"
              placeholder="Paste a long prompt — filler, hedging, duplicate constraints…"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              spellCheck
            />
            <div className="refine-playground-actions">
              <button
                type="button"
                className="refine-btn refine-btn-ghost refine-playground-clear"
                onClick={() => {
                  setDraft("");
                  setOptimized(null);
                  setDelta(null);
                  setQualityIndex(null);
                }}
              >
                Clear
              </button>
              <button
                type="button"
                className="refine-playground-refine-pill"
                onClick={runRefine}
              >
                Refine
              </button>
            </div>
          </div>
        </div>

        <div className="refine-playground-panel refine-playground-panel--output">
          <div className="refine-playground-output-heading">
            <label className="refine-playground-label" htmlFor="refine-output">
              output prompt
            </label>
            {optimized ? (
              <button
                type="button"
                className="refine-playground-copy"
                onClick={() => void copyOutput()}
              >
                Copy
              </button>
            ) : null}
          </div>
          <div
            className="refine-playground-panel-inner refine-playground-output-inner"
            id="refine-output"
          >
            {optimized !== null ? (
              <div className="refine-playground-output-text">{optimized}</div>
            ) : (
              <p className="refine-playground-placeholder">
                Run <strong>Refine</strong> to see your tightened prompt here.
              </p>
            )}
          </div>
        </div>
        </div>

      {optimized !== null && delta !== null ? (
        <p className="refine-playground-token-hint" aria-live="polite">
          <span className="refine-playground-token-hint--orig">
            Original · {origTok} tokens
          </span>
          <span className="refine-playground-token-arrow" aria-hidden>
            →
          </span>
          <span className="refine-playground-token-hint--opt">
            Refined · {optTok} tokens
          </span>
          <span className="refine-playground-token-hint-vis">
            <span
              className="refine-viz-bar-wrap refine-playground-mini-viz"
              aria-hidden
            >
              <span
                className="refine-viz-bar refine-viz-bar--orig"
                style={{ width: `${(origTok / maxTok) * 100}%` }}
              />
            </span>
            <span
              className="refine-viz-bar-wrap refine-playground-mini-viz"
              aria-hidden
            >
              <span
                className="refine-viz-bar refine-viz-bar--opt"
                style={{ width: `${(optTok / maxTok) * 100}%` }}
              />
            </span>
          </span>
        </p>
      ) : null}

      {delta ? (
        <div className="refine-metrics refine-playground-metrics">
          <div className="refine-metric">
            <div className="refine-metric-value">
              {Math.round(delta.tokensSaved)}
            </div>
            <div className="refine-metric-label">Input Δ</div>
          </div>
          <div className="refine-metric">
            <div className="refine-metric-value">
              {Math.round(delta.outputTokensSaved)}
            </div>
            <div className="refine-metric-label">Output Δ (est.)</div>
          </div>
          <div className="refine-metric">
            <div className="refine-metric-value">
              ${delta.moneySavedUsd.toFixed(4)}
            </div>
            <div className="refine-metric-label">This pass · $ (est.)</div>
          </div>
          <div className="refine-metric">
            <div className="refine-metric-value">
              {(delta.energySavedKwh * 1000).toFixed(2)}
            </div>
            <div className="refine-metric-label">Wh (est.)</div>
          </div>
        </div>
      ) : null}

      {delta && qualityIndex ? (
        <div className="refine-quality-panel refine-quality-panel--compact">
          <div className="refine-quality-panel-header">
            <div>
              <div className="refine-output-label">Quality retention index</div>
              <div
                className="refine-quality-score"
                title="Prompt-side alignment before inference"
              >
                {qualityIndex.score}
                <span
                  style={{
                    fontSize: "1.1rem",
                    fontWeight: 500,
                    opacity: 0.85,
                  }}
                >
                  /100
                </span>
              </div>
            </div>
            <div className="refine-quality-badges">
              <span
                className={`refine-quality-badge ${!qualityIndex.intentAligned ? "refine-quality-badge--off" : ""}`}
              >
                Intent
              </span>
              <span className="refine-quality-badge">
                Instruction ~{Math.round(qualityIndex.subjectOverlap01 * 100)}%
              </span>
              <span
                className={`refine-quality-badge ${!qualityIndex.formatPreserved ? "refine-quality-badge--off" : ""}`}
              >
                Format
              </span>
              <span
                className={`refine-quality-badge ${!qualityIndex.promptStructureSolid ? "refine-quality-badge--off" : ""}`}
              >
                Structure
              </span>
            </div>
          </div>
          <p className="refine-quality-panel-note">
            Same assignment, clearer prompt — not a score on the model&apos;s
            prose.
          </p>
        </div>
      ) : null}
      </div>
    </section>
  );
}
