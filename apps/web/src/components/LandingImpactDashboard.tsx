import { useCallback, useEffect, useState } from "react";
import type { EcoAggregateTotals } from "@shared/utils/calculator";
import { loadSiteSessionTotals } from "../lib/siteTotals";
import {
  hasExtensionStorage,
  loadExtensionTotals,
} from "../lib/extensionTotals";

function fmt(n: number, d = 2): string {
  if (!Number.isFinite(n)) {
    return "—";
  }
  return n.toLocaleString(undefined, { maximumFractionDigits: d });
}

export function LandingImpactDashboard() {
  const [site, setSite] = useState<EcoAggregateTotals>(() =>
    loadSiteSessionTotals(),
  );
  const [ext, setExt] = useState<EcoAggregateTotals | null>(null);
  const [extReady, setExtReady] = useState(false);

  const refresh = useCallback(async () => {
    setSite(loadSiteSessionTotals());
    if (hasExtensionStorage()) {
      const t = await loadExtensionTotals();
      setExt(t);
    } else {
      setExt(null);
    }
    setExtReady(true);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const onSite = () => setSite(loadSiteSessionTotals());
    window.addEventListener("ecoprompt-site-totals-changed", onSite);
    return () =>
      window.removeEventListener("ecoprompt-site-totals-changed", onSite);
  }, []);

  useEffect(() => {
    if (!hasExtensionStorage() || !chrome.storage?.onChanged) {
      return;
    }
    const listener = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string,
    ) => {
      if (area !== "local" || !changes.ecoAggregateTotals) {
        return;
      }
      void refresh();
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, [refresh]);

  const hasSiteActivity =
    site.totalTokensSaved > 0 ||
    site.totalOutputTokensSaved > 0 ||
    site.totalCarbonSaved > 0;

  return (
    <section
      id="impact-dashboard"
      className="refine-panel refine-dashboard-panel"
      style={{ marginBottom: "2.5rem" }}
    >
      <h2
        className="refine-panel-desc"
        style={{
          fontFamily: "var(--font-serif)",
          fontSize: "1.35rem",
          color: "var(--rf-chocolate)",
          marginBottom: "0.5rem",
        }}
      >
        Impact dashboard
      </h2>
      <p className="refine-sub" style={{ marginBottom: "1.25rem" }}>
        Totals update when you refine a prompt <strong>above</strong>. With the
        EcoPrompt extension, lifetime stats sync from Chrome — weekly history on{" "}
        <strong>every new tab</strong>.
      </p>

      <div className="refine-dashboard-savings-hero">
        <p className="refine-dashboard-savings-kicker">This page · session</p>
        <p className="refine-dashboard-savings-line">
          <span>Refinement has saved you </span>
          <span className="refine-dashboard-savings-money">
            +${fmt(site.totalMoneySaved, 4)}
          </span>
          <span> across </span>
          <span className="refine-dashboard-savings-tokens">
            {fmt(site.totalTokensSaved, 0)}
          </span>
          <span> input tokens (modeled $)</span>
        </p>
      </div>

      {hasExtensionStorage() && extReady ? (
        <>
          <h3
            className="refine-metric-label"
            style={{
              textAlign: "left",
              marginBottom: "0.75rem",
              fontSize: "0.7rem",
            }}
          >
            EcoPrompt extension — lifetime
          </h3>
          {ext ? (
            <>
              <div className="refine-dashboard-savings-hero refine-dashboard-savings-hero--ext">
                <p className="refine-dashboard-savings-kicker">
                  Extension · lifetime
                </p>
                <p className="refine-dashboard-savings-line">
                  <span>Estimated API $ avoided </span>
                  <span className="refine-dashboard-savings-money">
                    +${fmt(ext.totalMoneySaved, 4)}
                  </span>
                  <span> · </span>
                  <span className="refine-dashboard-savings-tokens">
                    {fmt(ext.totalTokensSaved, 0)}
                  </span>
                  <span> input tokens pruned</span>
                </p>
              </div>
              <div className="refine-dash-grid" style={{ marginTop: 0 }}>
                <div className="refine-dash-card">
                  <div className="refine-metric-label">Input tokens saved</div>
                  <div className="refine-metric-value">
                    {fmt(ext.totalTokensSaved, 0)}
                  </div>
                </div>
                <div className="refine-dash-card">
                  <div className="refine-metric-label">Output tokens (est.)</div>
                  <div className="refine-metric-value">
                    {fmt(ext.totalOutputTokensSaved, 0)}
                  </div>
                </div>
                <div className="refine-dash-card">
                  <div className="refine-metric-label">Modeled $ saved</div>
                  <div className="refine-metric-value">
                    ${fmt(ext.totalMoneySaved, 4)}
                  </div>
                </div>
                <div className="refine-dash-card">
                  <div className="refine-metric-label">CO₂ avoided (g)</div>
                  <div className="refine-metric-value">
                    {fmt(ext.totalCarbonSaved, 2)}
                  </div>
                </div>
                <div className="refine-dash-card">
                  <div className="refine-metric-label">Energy (kWh)</div>
                  <div className="refine-metric-value">
                    {fmt(ext.totalEnergySaved, 4)}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <p className="refine-hint" style={{ marginTop: 0 }}>
              Could not read extension storage. Open this page from the
              extension popup if totals stay empty.
            </p>
          )}
        </>
      ) : (
        <p className="refine-hint" style={{ marginTop: 0, marginBottom: "1.25rem" }}>
          Install the EcoPrompt extension to see lifetime input/output savings
          and carbon here when this page runs inside Chrome (
          <code style={{ fontSize: "0.75em" }}>chrome-extension://…</code>
          ). On a normal website URL, only session totals below apply.
        </p>
      )}

      <h3
        className="refine-metric-label"
        style={{
          textAlign: "left",
          marginTop: hasExtensionStorage() && ext ? "2rem" : 0,
          marginBottom: "0.75rem",
          fontSize: "0.7rem",
        }}
      >
        This page — session (this browser)
      </h3>
      <div className="refine-dash-grid" style={{ marginTop: 0 }}>
        <div className="refine-dash-card">
          <div className="refine-metric-label">Input tokens saved</div>
          <div className="refine-metric-value">
            {fmt(site.totalTokensSaved, 0)}
          </div>
        </div>
        <div className="refine-dash-card">
          <div className="refine-metric-label">Output tokens (est.)</div>
          <div className="refine-metric-value">
            {fmt(site.totalOutputTokensSaved, 0)}
          </div>
        </div>
        <div className="refine-dash-card">
          <div className="refine-metric-label">CO₂ avoided (g)</div>
          <div className="refine-metric-value">
            {fmt(site.totalCarbonSaved, 2)}
          </div>
        </div>
        <div className="refine-dash-card">
          <div className="refine-metric-label">Modeled $ saved</div>
          <div className="refine-metric-value">
            ${fmt(site.totalMoneySaved, 4)}
          </div>
        </div>
      </div>

      {!hasSiteActivity ? (
        <p
          className="refine-sub"
          style={{ marginTop: "1rem", fontSize: "0.85rem", fontStyle: "italic" }}
        >
          Refine a prompt above — session savings and $ will update here.
        </p>
      ) : null}
    </section>
  );
}
