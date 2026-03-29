import type { EcoAggregateTotals } from "../../utils/calculator";
import { ZERO_AGGREGATE_TOTALS } from "../../utils/calculator";

export function hasExtensionStorage(): boolean {
  return (
    typeof chrome !== "undefined" &&
    typeof chrome.storage !== "undefined" &&
    typeof chrome.storage.local !== "undefined"
  );
}

export async function loadExtensionTotals(): Promise<EcoAggregateTotals | null> {
  if (!hasExtensionStorage()) {
    return null;
  }
  try {
    const { getEcoAggregateTotals } = await import("../../utils/storage");
    return await getEcoAggregateTotals();
  } catch {
    return null;
  }
}

export function emptyTotals(): EcoAggregateTotals {
  return { ...ZERO_AGGREGATE_TOTALS };
}
