import { useCallback, useEffect, useState } from "react";
import type { EcoAggregateTotals } from "@shared/utils/calculator";
import { loadSiteSessionTotals } from "../lib/siteTotals";

function fmt(n: number, d = 0): string {
  if (!Number.isFinite(n)) {
    return "—";
  }
  return n.toLocaleString(undefined, { maximumFractionDigits: d });
}

/**
 * Token-forward metrics strip (dashboard-style) — session totals from this page.
 * Pairs with the compression playground; mirrors extension “impact” vocabulary.
 */
export function LandingHeroStats() {
  const [totals, setTotals] = useState<EcoAggregateTotals>(() =>
    loadSiteSessionTotals(),
  );

  const refresh = useCallback(() => {
    setTotals(loadSiteSessionTotals());
  }, []);

  useEffect(() => {
    window.addEventListener("ecoprompt-site-totals-changed", refresh);
    return () =>
      window.removeEventListener("ecoprompt-site-totals-changed", refresh);
  }, [refresh]);

  const wh = totals.totalEnergySaved * 1000;

  return (
    <div className="refine-hero-stats" aria-label="Session token and energy estimates">
      <div className="refine-hero-stats-grid">
        <div className="refine-hero-stat">
          <span className="refine-hero-stat-label">Input tokens saved</span>
          <span className="refine-hero-stat-value">{fmt(totals.totalTokensSaved, 0)}</span>
        </div>
        <div className="refine-hero-stat">
          <span className="refine-hero-stat-label">Output Δ (est.)</span>
          <span className="refine-hero-stat-value">
            {fmt(totals.totalOutputTokensSaved, 0)}
          </span>
        </div>
        <div className="refine-hero-stat">
          <span className="refine-hero-stat-label">Wh (est.)</span>
          <span className="refine-hero-stat-value">{fmt(wh, 2)}</span>
        </div>
        <div className="refine-hero-stat">
          <span className="refine-hero-stat-label">$ modeled</span>
          <span className="refine-hero-stat-value">{fmt(totals.totalMoneySaved, 4)}</span>
        </div>
      </div>
      <p className="refine-hero-stats-note">
        Session scope · same counters as the refiner at the top of the page. Refine
        a prompt to move these numbers.
      </p>
    </div>
  );
}
