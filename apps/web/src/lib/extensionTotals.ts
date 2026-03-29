import type { EcoAggregateTotals } from "@shared/utils/calculator";
import { ZERO_AGGREGATE_TOTALS } from "@shared/utils/calculator";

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
    const { getEcoAggregateTotals } = await import("@shared/utils/storage");
    return await getEcoAggregateTotals();
  } catch {
    return null;
  }
}

export function emptyTotals(): EcoAggregateTotals {
  return { ...ZERO_AGGREGATE_TOTALS };
}
