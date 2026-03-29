import {
  ZERO_AGGREGATE_TOTALS,
  mergeAggregateTotals,
  type EcoAggregateTotals,
  type OptimizationSavingsDelta,
} from "@shared/utils/calculator";

const SITE_KEY = "ecoprompt_refine_site_totals";

export function loadSiteSessionTotals(): EcoAggregateTotals {
  try {
    const raw = localStorage.getItem(SITE_KEY);
    if (!raw) {
      return { ...ZERO_AGGREGATE_TOTALS };
    }
    const p = JSON.parse(raw) as EcoAggregateTotals;
    if (
      typeof p.totalTokensSaved === "number" &&
      typeof p.totalEnergySaved === "number" &&
      typeof p.totalCarbonSaved === "number" &&
      typeof p.totalMoneySaved === "number"
    ) {
      return {
        ...p,
        totalOutputTokensSaved:
          typeof p.totalOutputTokensSaved === "number"
            ? p.totalOutputTokensSaved
            : 0,
      };
    }
  } catch {
    /* ignore */
  }
  return { ...ZERO_AGGREGATE_TOTALS };
}

export function addSiteSessionDelta(delta: OptimizationSavingsDelta): EcoAggregateTotals {
  const next = mergeAggregateTotals(loadSiteSessionTotals(), delta);
  try {
    localStorage.setItem(SITE_KEY, JSON.stringify(next));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("ecoprompt-site-totals-changed"));
    }
  } catch {
    /* ignore */
  }
  return next;
}
