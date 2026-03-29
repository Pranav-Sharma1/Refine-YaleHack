import {
  ZERO_AGGREGATE_TOTALS,
  mergeAggregateTotals,
  type EcoAggregateTotals,
  type OptimizationSavingsDelta,
} from "./calculator";

export const ECO_AGGREGATE_KEY = "ecoAggregateTotals" as const;
export const ECO_GRID_INTENSITY_KEY = "ecoGridIntensityGPerKWh" as const;

function isEcoAggregateTotals(value: unknown): value is EcoAggregateTotals {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const o = value as Record<string, unknown>;
  return (
    typeof o.totalTokensSaved === "number" &&
    typeof o.totalEnergySaved === "number" &&
    typeof o.totalCarbonSaved === "number" &&
    typeof o.totalMoneySaved === "number"
  );
}

export async function getEcoAggregateTotals(): Promise<EcoAggregateTotals> {
  try {
    const data = await chrome.storage.local.get(ECO_AGGREGATE_KEY);
    const raw = data[ECO_AGGREGATE_KEY];
    if (!isEcoAggregateTotals(raw)) {
      return { ...ZERO_AGGREGATE_TOTALS };
    }
    return {
      ...ZERO_AGGREGATE_TOTALS,
      ...raw,
    };
  } catch (err) {
    console.error("[EcoPrompt] getEcoAggregateTotals failed:", err);
    return { ...ZERO_AGGREGATE_TOTALS };
  }
}

export async function incrementEcoAggregateTotals(
  delta: OptimizationSavingsDelta,
): Promise<void> {
  try {
    const current = await getEcoAggregateTotals();
    const next = mergeAggregateTotals(current, delta);
    await chrome.storage.local.set({ [ECO_AGGREGATE_KEY]: next });
  } catch (err) {
    console.error("[EcoPrompt] incrementEcoAggregateTotals failed:", err);
  }
}

