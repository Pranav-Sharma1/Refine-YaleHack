import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  CloudOff,
  Coins,
  Leaf,
  Zap,
} from "lucide-react";
import { getEcoAggregateTotals } from "@shared/utils/storage";
import type { EcoAggregateTotals } from "@shared/utils/calculator";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; totals: EcoAggregateTotals }
  | { status: "error"; message: string };

export function Popup() {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const totals = await getEcoAggregateTotals();
        if (!cancelled) {
          setState({ status: "ready", totals });
        }
      } catch (e) {
        const message = e instanceof Error ? e.message : "Failed to load data";
        if (!cancelled) {
          setState({ status: "error", message });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const whDisplay = useMemo(() => {
    if (state.status !== "ready") {
      return null;
    }
    const wattHours = state.totals.totalEnergySaved * 1000;
    return wattHours.toLocaleString(undefined, {
      maximumFractionDigits: 2,
    });
  }, [state]);

  return (
    <div
      className="eco-flex eco-min-h-[450px] eco-w-full eco-flex-col"
      style={{
        background: "#f2ebe1",
        color: "#2a1f1a",
        fontFamily: "'Inter', system-ui, sans-serif",
      }}
    >
      {/* Brand Header */}
      <header
        className="eco-px-6 eco-py-5 eco-border-b"
        style={{ borderColor: "#e5dcd4" }}
      >
        <div className="eco-flex eco-items-center eco-justify-between">
          <h1
            className="eco-text-2xl eco-font-semibold"
            style={{
              fontFamily: "'Playfair Display', Georgia, serif",
              color: "#a85a3c",
              letterSpacing: "-0.02em",
            }}
          >
            refine.
          </h1>
          <span
            className="eco-rounded-full eco-px-3 eco-py-1 eco-text-[10px] eco-font-bold eco-uppercase"
            style={{
              letterSpacing: "0.12em",
              background: "#e5dcd4",
              color: "#5c4a42",
            }}
          >
            Societal Impact Track
          </span>
        </div>
        <p
          className="eco-mt-1 eco-text-xs eco-italic"
          style={{ color: "#5c4a42" }}
        >
          Measurable operational efficiency.
        </p>
      </header>

      <main className="eco-flex-1 eco-space-y-4 eco-px-6 eco-py-6">
        {state.status === "loading" ? (
          <p className="eco-text-sm eco-italic" style={{ color: "#5c4a42" }}>
            Calculating impact...
          </p>
        ) : null}
        {state.status === "error" ? (
          <p className="eco-text-sm" style={{ color: "#b91c1c" }}>
            {state.message}
          </p>
        ) : null}

        {state.status === "ready" ? (
          <section className="eco-grid eco-grid-cols-1 eco-gap-5">
            <div
              className="eco-border-l-4 eco-pl-4 eco-mb-2"
              style={{ borderColor: "#a85a3c" }}
            >
              <h2
                className="eco-text-sm eco-italic"
                style={{
                  fontFamily: "'Playfair Display', Georgia, serif",
                  color: "#2a1f1a",
                }}
              >
                Lifetime Efficiency Report
              </h2>
            </div>

            <StatCard
              icon={<Zap className="eco-h-5 eco-w-5" />}
              label="Tokens pruned"
              value={state.totals.totalTokensSaved.toLocaleString()}
              hint="Input tokens removed or avoided vs. original drafts."
            />
            <StatCard
              icon={<Coins className="eco-h-5 eco-w-5" />}
              label="API $ saved"
              value={`$${state.totals.totalMoneySaved.toFixed(4)}`}
              hint="Modeled at $0.005 per 1K tokens pruned."
            />
            <StatCard
              icon={<Leaf className="eco-h-5 eco-w-5" />}
              label="Watt-hours saved"
              value={whDisplay !== null ? `${whDisplay} Wh` : "—"}
              hint="Estimated electrical energy avoided."
            />
            <StatCard
              icon={<CloudOff className="eco-h-5 eco-w-5" />}
              label="CO₂ prevented"
              value={`${state.totals.totalCarbonSaved.toFixed(2)} g`}
              hint="CO₂eq using grid intensity × energy model."
            />
          </section>
        ) : null}
      </main>

      <footer
        className="eco-px-6 eco-py-4 eco-border-t eco-text-center eco-text-[10px]"
        style={{
          background: "rgba(229,220,212,0.3)",
          borderColor: "#e5dcd4",
          color: "#5c4a42",
        }}
      >
        shorter doesn't mean vague
      </footer>
    </div>
  );
}

function StatCard(props: {
  icon: ReactNode;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <article
      className="eco-relative eco-border eco-rounded-lg eco-p-4 eco-transition-all"
      style={{
        background: "rgba(250,248,245,0.5)",
        borderColor: "#e5dcd4",
        borderRadius: "12px",
      }}
    >
      <div className="eco-flex eco-items-center eco-gap-2 eco-mb-1">
        <span style={{ color: "#a85a3c" }}>{props.icon}</span>
        <span
          className="eco-text-[10px] eco-font-bold eco-uppercase"
          style={{ letterSpacing: "0.12em", color: "#5c4a42" }}
        >
          {props.label}
        </span>
      </div>
      <p
        className="eco-text-2xl eco-font-semibold"
        style={{
          fontFamily: "'Playfair Display', Georgia, serif",
          color: "#3d2b1f",
        }}
      >
        {props.value}
      </p>
      <p
        className="eco-mt-1 eco-text-[11px] eco-leading-relaxed"
        style={{ color: "#5c4a42" }}
      >
        {props.hint}
      </p>
    </article>
  );
}