export const B_IN_KWH_PER_TOKEN = 0.0000015;
export const B_OUT_KWH_PER_TOKEN = 0.000002;
export const DEFAULT_GRID_G_PER_KWH = 400;

export type EcoAggregateTotals = {
  totalTokensSaved: number;
  /** Estimated output tokens avoided (bounded vs unbounded heuristic). */
  totalOutputTokensSaved: number;
  totalEnergySaved: number;
  totalCarbonSaved: number;
  totalMoneySaved: number;
};

export const ZERO_AGGREGATE_TOTALS: EcoAggregateTotals = {
  totalTokensSaved: 0,
  totalOutputTokensSaved: 0,
  totalEnergySaved: 0,
  totalCarbonSaved: 0,
  totalMoneySaved: 0,
};

/**
 * True when the prompt signals a shorter / structured answer (caps, bullets, brief, etc.).
 * Avoid matching the substring "words" inside "keywords" — that made almost every prompt
 * look "bounded" and zeroed out output-token savings vs the refined prompt.
 */
export function isOutputBounded(promptText: string): boolean {
  const t = promptText;
  return (
    /\b\d+\s*(?:words?|chars?|characters|sentences?|paragraphs?|lines?|bullets?|points?)\b/i.test(t) ||
    /\b(?:bullet|numbered)\s+points?\b/i.test(t) ||
    /\bbullet\s+points?\b/i.test(t) ||
    /\banswer\s+in\s+\d+/i.test(t) ||
    /\b(?:max|maximum|at\s+most|no\s+more\s+than)\s+\d+\s+words?\b/i.test(t) ||
    /\b(?:brief|concise|short|summarize|summary|tl;dr)\b/i.test(t) ||
    /\b(?:list|outline)\s+(?:the|only|format|key)\b/i.test(t)
  );
}

/** Same 150 / 500 heuristic as the energy model (bounded output vs long generation). */
export function estimateOutputTokensForPrompt(promptText: string): number {
  return isOutputBounded(promptText) ? 150 : 500;
}

/**
 * Output-token savings: (1) format tier change 500↔150, (2) if tier unchanged but input
 * tokens were pruned, attribute part of expected completion shrink to output-side savings.
 */
export function estimateOutputTokensSavedDelta(
  originalPrompt: string,
  optimizedPrompt: string,
  inputTokensSaved: number,
  originalInputTokens: number,
): number {
  const before = estimateOutputTokensForPrompt(originalPrompt);
  const after = estimateOutputTokensForPrompt(optimizedPrompt);
  let delta = Math.max(0, before - after);

  if (delta === 0 && inputTokensSaved > 0 && originalInputTokens >= 8) {
    const compressionRatio = Math.min(0.55, inputTokensSaved / originalInputTokens);
    delta = Math.round(before * compressionRatio * 0.38);
  }
  return delta;
}

export function energyKWh(inputTokens: number, outputTokens: number): number {
  return (
    inputTokens * B_IN_KWH_PER_TOKEN + outputTokens * B_OUT_KWH_PER_TOKEN
  );
}

export function carbonGramsFromPrompt(
  inputTokens: number,
  promptText: string,
  gridGPerKWh: number,
): number {
  const outputTokens = isOutputBounded(promptText) ? 150 : 500;
  const kWh = energyKWh(inputTokens, outputTokens);
  return kWh * gridGPerKWh;
}

export function wattHoursFromPrompt(
  inputTokens: number,
  promptText: string,
): number {
  const outputTokens = isOutputBounded(promptText) ? 150 : 500;
  return energyKWh(inputTokens, outputTokens) * 1000;
}

export function estimateWhSaved(
  originalInputTokens: number,
  originalPrompt: string,
  optimizedInputTokens: number,
  optimizedPrompt: string,
): number {
  const whBefore = wattHoursFromPrompt(originalInputTokens, originalPrompt);
  const whAfter = wattHoursFromPrompt(optimizedInputTokens, optimizedPrompt);
  return Math.max(0, whBefore - whAfter);
}

export function estimateEnergySavedKwh(
  originalInputTokens: number,
  originalPrompt: string,
  optimizedInputTokens: number,
  optimizedPrompt: string,
): number {
  return (
    estimateWhSaved(
      originalInputTokens,
      originalPrompt,
      optimizedInputTokens,
      optimizedPrompt,
    ) / 1000
  );
}

export function estimateCarbonSavedGrams(
  originalInputTokens: number,
  originalPrompt: string,
  optimizedInputTokens: number,
  optimizedPrompt: string,
  gridGPerKWh: number,
): number {
  const before = carbonGramsFromPrompt(
    originalInputTokens,
    originalPrompt,
    gridGPerKWh,
  );
  const after = carbonGramsFromPrompt(
    optimizedInputTokens,
    optimizedPrompt,
    gridGPerKWh,
  );
  return Math.max(0, before - after);
}

export function apiCostSavedUsd(tokensSaved: number): number {
  return (tokensSaved / 1000) * 0.005;
}

export type OptimizationSavingsDelta = {
  tokensSaved: number;
  /** Estimated output-token reduction from prompt change (heuristic). */
  outputTokensSaved: number;
  energySavedKwh: number;
  carbonSavedGrams: number;
  moneySavedUsd: number;
};

export function buildOptimizationSavingsDelta(
  originalInputTokens: number,
  originalPrompt: string,
  optimizedInputTokens: number,
  optimizedPrompt: string,
  gridGPerKWh: number,
): OptimizationSavingsDelta {
  const tokensSaved = Math.max(0, originalInputTokens - optimizedInputTokens);
  const outputTokensSaved = estimateOutputTokensSavedDelta(
    originalPrompt,
    optimizedPrompt,
    tokensSaved,
    originalInputTokens,
  );
  return {
    tokensSaved,
    outputTokensSaved,
    energySavedKwh: estimateEnergySavedKwh(
      originalInputTokens,
      originalPrompt,
      optimizedInputTokens,
      optimizedPrompt,
    ),
    carbonSavedGrams: estimateCarbonSavedGrams(
      originalInputTokens,
      originalPrompt,
      optimizedInputTokens,
      optimizedPrompt,
      gridGPerKWh,
    ),
    moneySavedUsd: apiCostSavedUsd(tokensSaved),
  };
}

export function mergeAggregateTotals(
  current: EcoAggregateTotals,
  delta: OptimizationSavingsDelta,
): EcoAggregateTotals {
  return {
    totalTokensSaved: current.totalTokensSaved + delta.tokensSaved,
    totalOutputTokensSaved:
      (current.totalOutputTokensSaved ?? 0) + delta.outputTokensSaved,
    totalEnergySaved: current.totalEnergySaved + delta.energySavedKwh,
    totalCarbonSaved: current.totalCarbonSaved + delta.carbonSavedGrams,
    totalMoneySaved: current.totalMoneySaved + delta.moneySavedUsd,
  };
}
