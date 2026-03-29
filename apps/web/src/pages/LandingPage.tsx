import { PromptRefiner } from "../components/PromptRefiner";
import { LandingImpactDashboard } from "../components/LandingImpactDashboard";
import { LandingHeroStats } from "../components/LandingHeroStats";
import { QualityValueProp } from "../components/QualityValueProp";

export function LandingPage() {
  return (
    <div className="refine-container">
      <header className="refine-header">
        <div className="refine-logo">refine.</div>
        <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
          <span className="refine-badge">Societal impact track</span>
          <nav className="refine-nav">
            <a href="#quality">Why refine</a>
            <a href="#impact-dashboard">Dashboard</a>
            <a href="#try">Try refiner</a>
          </nav>
          <a
            href="https://chromewebstore.google.com/detail/refine/placeholder"
            target="_blank"
            rel="noopener noreferrer"
            className="refine-btn refine-btn-primary refine-install-btn"
          >
            Install extension
          </a>
        </div>
      </header>

      <PromptRefiner />

      <LandingImpactDashboard />

      <section className="refine-hero">
        <blockquote className="refine-blockquote">
          <p className="refine-hero-quote">
            AI is scaling faster than any infrastructure in history — yet{" "}
            <span className="refine-accent">
              a single ChatGPT query can use far more energy than a classic web
              search
            </span>
            , and a share of that is tied to how large your prompt is before the
            model even answers.
          </p>
        </blockquote>
        <p className="refine-sub">
          Bloated prompts and oversized models compound waste. Every extra token
          is a billing line item — and a carbon emission.{" "}
          <strong>refine.</strong> sits between you and the LLM: measurable
          operational efficiency <em>and</em> a prompt-side{" "}
          <strong>quality retention index</strong> so shorter doesn&apos;t mean
          vague.
        </p>
        <LandingHeroStats />
      </section>

      <QualityValueProp />

      <section className="refine-measure" style={{ marginBottom: "2.5rem" }}>
        <h2
          className="refine-panel-desc"
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "1.35rem",
            color: "var(--rf-chocolate)",
            marginBottom: "0.75rem",
          }}
        >
          How impact is measured (transparently)
        </h2>
        <ul
          className="refine-sub"
          style={{
            margin: 0,
            paddingLeft: "1.25rem",
            maxWidth: "42rem",
            lineHeight: 1.65,
          }}
        >
          <li style={{ marginBottom: "0.65rem" }}>
            <strong>Input tokens</strong> are counted locally (same tokenizer as
            the extension). Savings = tokens in your draft minus tokens in the
            refined prompt — that is directly measurable.
          </li>
          <li style={{ marginBottom: "0.65rem" }}>
            <strong>Output tokens</strong> are not read from the model; we
            estimate likely completion length from your prompt (e.g. “reply in
            bullet points” → shorter expected answer than “write a long essay”).
            Changing the prompt can shift that estimate — shown as{" "}
            <em>output tokens saved</em> alongside input savings.
          </li>
          <li style={{ marginBottom: "0.65rem" }}>
            <strong>Energy &amp; CO₂</strong> combine those token estimates with
            fixed per-token factors and grid carbon intensity (from the
            extension background). They are <em>modeled</em> footprints, not
            metered datacenter bills.
          </li>
          <li style={{ marginBottom: "0.65rem" }}>
            <strong>Quality retention index</strong> (0–100) scores how well the
            refined prompt still encodes your intent, instruction overlap, format
            cues, and structure — <em>before</em> the model answers. It does{" "}
            <strong>not</strong> judge the prose of the final reply; see{" "}
            <a href="#quality">Why refine</a> for the full story.
          </li>
          <li>
            <strong>Full history</strong> with weekly input/output savings and
            carbon lives in the EcoPrompt extension — open a{" "}
            <strong>new browser tab</strong> after installing to see your
            dashboard.
          </li>
        </ul>
      </section>

      <div className="refine-cards">
        <article className="refine-card refine-card--problem">
          <div className="refine-card-label">The problem</div>
          <h3>Compute and carbon add up from prompts that are longer than they need to be.</h3>
          <p>
            At scale, filler phrases and redundant constraints burn electricity.
            Politeness has a cost when multiplied by billions of requests — the
            same insight that has driven public discussion of token economics at
            major labs.
          </p>
        </article>
        <article className="refine-card refine-card--solution">
          <div className="refine-card-label">The solution</div>
          <h3>An AI-native prompt refiner and model router in your browser.</h3>
          <p>
            Fewer tokens. Leaner model choice where it matters. Same intent —
            with estimated energy and CO₂ avoided per refinement. Use the
            extension on ChatGPT, Claude, Gemini, or Perplexity, or try the
            engine right here.
          </p>
        </article>
      </div>

      <footer
        className="refine-sub"
        style={{
          marginTop: "3rem",
          paddingTop: "1.5rem",
          borderTop: "1px solid rgba(168, 90, 60, 0.2)",
          fontSize: "0.8rem",
          color: "var(--rf-text-muted)",
        }}
      >
        Public site:{" "}
        <a
          href="https://refine.green/"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: "var(--rf-terracotta)", fontWeight: 600 }}
        >
          refine.green
        </a>{" "}
        — same story, shareable link. Extension features (storage, new-tab
        dashboard) stay in Chrome.
      </footer>
    </div>
  );
}
