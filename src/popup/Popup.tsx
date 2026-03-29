import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  CloudOff,
  Coins,
  Leaf,
  Zap,
} from "lucide-react";
import { getEcoAggregateTotals } from "../utils/storage";
import type { EcoAggregateTotals } from "../utils/calculator";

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
    <div className="eco-flex eco-min-h-[450px] eco-w-full eco-flex-col eco-bg-[#F5F2ED] eco-font-sans eco-text-[#2D2926]">
      {/* Brand Header */}
      <header className="eco-px-6 eco-py-6 eco-border-b eco-border-[#E2DED7]">
        <div className="eco-flex eco-items-center eco-justify-between">
          <h1 className="eco-text-2xl eco-font-serif eco-font-medium eco-text-[#8C5E45]">
            refine<span className="eco-text-[#8C5E45]">.</span>
          </h1>
          <span className="eco-rounded-full eco-bg-[#E2DED7] eco-px-3 eco-py-1 eco-text-[10px] eco-font-bold eco-uppercase eco-tracking-widest eco-text-[#5A544E]">
            Societal Impact Track
          </span>
        </div>
        <p className="eco-mt-1 eco-text-xs eco-italic eco-text-[#7A746E]">
          Measurable operational efficiency.
        </p>
      </header>

      <main className="eco-flex-1 eco-space-y-4 eco-px-6 eco-py-6">
        {state.status === "loading" ? (
          <p className="eco-text-sm eco-italic eco-text-[#7A746E]">Calculating impact...</p>
        ) : null}
        {state.status === "error" ? (
          <p className="eco-text-sm eco-text-red-700">{state.message}</p>
        ) : null}
        
        {state.status === "ready" ? (
          <section className="eco-grid eco-grid-cols-1 eco-gap-5">
            {/* The primary impact bar inspired by the vertical line in the website image */}
            <div className="eco-border-l-4 eco-border-[#8C5E45] eco-pl-4 eco-mb-2">
              <h2 className="eco-text-sm eco-font-serif eco-italic eco-text-[#2D2926]">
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

      <footer className="eco-px-6 eco-py-4 eco-bg-[#E2DED7]/30 eco-border-t eco-border-[#E2DED7]">
        <p className="eco-text-[10px] eco-text-[#7A746E] eco-text-center">
          shorter doesn't mean vague
        </p>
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
    <article className="eco-group eco-relative eco-bg-white/50 eco-border eco-border-[#E2DED7] eco-rounded-lg eco-p-4 eco-transition-all hover:eco-bg-white hover:eco-shadow-sm">
      <div className="eco-flex eco-items-center eco-gap-2 eco-mb-1">
        <span className="eco-text-[#8C5E45]">
          {props.icon}
        </span>
        <span className="eco-text-[10px] eco-font-bold eco-uppercase eco-tracking-wider eco-text-[#7A746E]">
          {props.label}
        </span>
      </div>
      <p className="eco-text-2xl eco-font-serif eco-font-semibold eco-text-[#2D2926]">
        {props.value}
      </p>
      <p className="eco-mt-1 eco-text-[11px] eco-leading-relaxed eco-text-[#7A746E]">
        {props.hint}
      </p>
    </article>
  );
}