/**
 * Marketing block: efficiency + quality retention (prompt-side index), not subjective answer grading.
 */
export function QualityValueProp() {
  return (
    <section
      id="quality"
      className="refine-quality-section"
      style={{ marginBottom: "3rem" }}
    >
      <p
        className="refine-card-label"
        style={{ marginBottom: "0.75rem", color: "var(--rf-text-muted)" }}
      >
        Why refine.
      </p>
      <h2
        style={{
          fontFamily: "var(--font-serif)",
          fontSize: "clamp(1.5rem, 3vw, 2rem)",
          color: "var(--rf-chocolate)",
          lineHeight: 1.25,
          margin: "0 0 1rem",
          maxWidth: "38ch",
        }}
      >
        Operational efficiency — without trading away answer quality.
      </h2>
      <p className="refine-sub" style={{ maxWidth: "52ch", marginBottom: "2rem" }}>
        Most “green AI” stories stop at <strong>fewer watts</strong>. refine. is
        built for teams that also care about <strong>reliable outcomes</strong>:
        the model still has to do the right work. We tighten the{" "}
        <em>prompt</em>, not your standards — so you burn less compute on
        preamble, hedging, and duplicate instructions while keeping a clear task,
        role, and format for the model to follow.
      </p>

      <div className="refine-quality-split">
        <article className="refine-quality-pillar refine-quality-pillar--efficiency">
          <h3 className="refine-quality-pillar-title">Operational efficiency</h3>
          <ul className="refine-quality-list">
            <li>
              <strong>Input tokens</strong> — measured savings vs. your draft
              (fewer tokens in = less attention work before the first answer
              token).
            </li>
            <li>
              <strong>Output planning</strong> — we estimate expected completion
              length from how you bound the task (lists vs. essays), so savings
              reflect leaner generations when you ask for leaner answers.
            </li>
            <li>
              <strong>Energy &amp; CO₂</strong> — modeled from those tokens plus
              grid carbon intensity; ideal for trends and comparisons, not lab
              metering.
            </li>
          </ul>
        </article>
        <article className="refine-quality-pillar refine-quality-pillar--retention">
          <h3 className="refine-quality-pillar-title">Quality retention index</h3>
          <p className="refine-quality-lede">
            A <strong>0–100 prompt-side score</strong> (shown when you refine
            below) built from signals we can verify <em>before</em> inference —
            not a subjective grade of the model&apos;s eventual paragraph.
          </p>
          <ul className="refine-quality-list">
            <li>
              <strong>Intent alignment</strong> — same task class (e.g. explain
              vs. code) after refinement.
            </li>
            <li>
              <strong>Instruction overlap</strong> — your core ask is still
              represented in the mined instruction line.
            </li>
            <li>
              <strong>Format &amp; constraints</strong> — length, bullets, tables,
              or tone you asked for are carried forward or explicitly restated.
            </li>
            <li>
              <strong>Prompt structure</strong> — role, substantive task, and a
              clear deliverable so the model isn&apos;t guessing from fluff.
            </li>
          </ul>
          <p className="refine-quality-footnote">
            Final answer quality still depends on the model and your use case;
            our index proves we didn&apos;t strip the assignment into something
            vague — we made it <em>operable</em> and <em>shorter</em>.
          </p>
        </article>
      </div>

      <div className="refine-quality-metrics-row" aria-hidden>
        <div className="refine-quality-metric-chip">
          <span className="refine-quality-metric-pct">26%</span>
          <span className="refine-quality-metric-label">Intent</span>
        </div>
        <div className="refine-quality-metric-chip">
          <span className="refine-quality-metric-pct">24%</span>
          <span className="refine-quality-metric-label">Instruction</span>
        </div>
        <div className="refine-quality-metric-chip">
          <span className="refine-quality-metric-pct">25%</span>
          <span className="refine-quality-metric-label">Format</span>
        </div>
        <div className="refine-quality-metric-chip">
          <span className="refine-quality-metric-pct">25%</span>
          <span className="refine-quality-metric-label">Structure</span>
        </div>
      </div>
      <p
        className="refine-sub"
        style={{
          fontSize: "0.8rem",
          marginTop: "1rem",
          maxWidth: "56ch",
        }}
      >
        The same four weights power the live{" "}
        <strong>Quality retention index</strong> when you click{" "}
        <em>Refine prompt</em> below.
      </p>
    </section>
  );
}
